package com.swoopdive.app.core

import com.sun.net.httpserver.HttpExchange
import com.sun.net.httpserver.HttpServer
import org.json.JSONObject
import org.junit.After
import org.junit.Assert.*
import org.junit.Test
import java.net.InetSocketAddress
import java.util.concurrent.Executors

/** The talk with a service, against a small server of the test's own that speaks both formats. */
class StreamTest {
    private val pool = Executors.newCachedThreadPool()
    private val server = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0).apply { executor = pool; start() }
    private val at = "http://127.0.0.1:${server.address.port}"
    private val seen = ArrayList<Pair<JSONObject, Map<String, String>>>()
    @After fun away() { server.stop(0); pool.shutdownNow() }

    private fun on(path: String, f: HttpExchange.(JSONObject) -> Unit) { server.createContext(path) { x -> try { val b = JSONObject(x.requestBody.reader().readText().ifEmpty { "{}" }); synchronized(seen) { seen += b to x.requestHeaders.entries.associate { it.key.lowercase() to it.value.first() } }; x.f(b) } catch (_: java.io.IOException) {} finally { x.close() } } }
    private fun HttpExchange.stream(parts: List<String>, gap: Long = 0) { responseHeaders.add("content-type", "text/event-stream"); sendResponseHeaders(200, 0); for (p in parts) { responseBody.write(p.toByteArray()); responseBody.flush(); if (gap > 0) Thread.sleep(gap) } }
    private fun HttpExchange.say(status: Int, t: String) { responseHeaders.add("content-type", "application/json"); sendResponseHeaders(status, t.toByteArray().size.toLong()); responseBody.write(t.toByteArray()) }
    private fun open(t: String) = "data: " + JSONObject("""{"choices":[{"delta":{}}]}""").also { it.getJSONArray("choices").getJSONObject(0).getJSONObject("delta").put("content", t) } + "\n\n"
    private fun claude(t: String) = "event: content_block_delta\ndata: " + JSONObject().put("type", "content_block_delta").put("delta", JSONObject().put("type", "text_delta").put("text", t)) + "\n\n"
    private val talk get() = Talk("system words").apply { user("hello", "screen") }

    @Test(timeout = 15000) fun `the OpenAI format, piece by piece`() {
        on("/v1/chat/completions") { stream(listOf(": keepalive\n\n", open("click "), open("Next\n"), "data: {\"choices\":[],\"usage\":{}}\n\n", "data: [DONE]\n\n"), 60) }
        val got = ArrayList<String>(); assertEquals("click Next\n", AiClient(AiAccount("$at/v1", "m", "k-12345")).ask(talk) { got += it }); assertEquals(listOf("click ", "Next\n"), got); assertEquals("Bearer k-12345", seen[0].second["authorization"])
    }
    @Test(timeout = 15000) fun `the Anthropic format is found when the other does not answer`() {
        on("/") { say(404, "{}") }; on("/v1/messages") { stream(listOf("event: message_start\ndata: {\"type\":\"message_start\"}\n\n", claude("open "), claude("Clock"), "event: message_stop\ndata: {\"type\":\"message_stop\"}\n\n")) }
        var door: Door? = null; assertEquals("open Clock", AiClient(AiAccount(at, "claude-x", "k-12345")) { door = it }.ask(talk) {}); assertEquals(Format.ANTHROPIC, door!!.format); assertEquals("k-12345", seen.last().second["x-api-key"]); assertEquals("2023-06-01", seen.last().second["anthropic-version"])
    }
    @Test(timeout = 15000) fun `stop hangs up at once`() {
        on("/v1/chat/completions") { stream(List(200) { open("click A\n") }, 50) }; val c = AiClient(AiAccount("$at/v1", "m", "k")); val t = System.currentTimeMillis(); var n = 0
        c.ask(talk) { if (++n == 3) c.stop() }; assertTrue(n <= 4); assertTrue(System.currentTimeMillis() - t < 3000)
    }
    @Test(timeout = 15000) fun `stop also ends an answer that has not begun`() { on("/v1/chat/completions") { Thread.sleep(8000) }; val c = AiClient(AiAccount("$at/v1", "m", "k")); Thread { Thread.sleep(300); c.stop() }.start(); val t = System.currentTimeMillis(); assertEquals("", c.ask(talk) {}); assertTrue(System.currentTimeMillis() - t < 3000) }
    @Test(timeout = 15000) fun `what a service does not take is left out`() {
        on("/v1/chat/completions") { b -> if (b.has("reasoning_effort")) say(400, """{"error":{"message":"unknown parameter: reasoning_effort"}}""") else if (b.toString().contains("image_url")) say(400, """{"error":{"message":"this model does not support image input"}}""") else stream(listOf(open("ok"))) }
        val c = AiClient(AiAccount("$at/v1", "gpt-5", "k")); assertEquals("ok", c.ask(Talk("s").apply { user("a", "b", Picture("QUJD", 1, 1)) }) {}); assertTrue(c.blind); assertEquals(3, seen.size)
    }
    @Test(timeout = 15000) fun `a picture that breaks the answer is left out`() {
        on("/v1/chat/completions") { b -> stream(listOf(if (b.toString().contains("image_url")) "event: error\ndata: {\"error\":{\"message\":\"failed\"}}\n\n" else open("ok"))) }
        val c = AiClient(AiAccount("$at/v1", "m", "k")); assertEquals("ok", c.ask(Talk("s").apply { user("a", "b", Picture("QUJD", 1, 1)) }) {}); assertTrue(c.blind)
        try { AiClient(AiAccount("$at/v1", "m", "k")).also { server.removeContext("/v1/chat/completions"); on("/v1/chat/completions") { stream(listOf("data: {\"error\":{\"message\":\"failed\"}}\n\n")) } }.ask(talk) {}; fail() } catch (e: AiError) { assertEquals("failed", e.message) }
    }
    @Test(timeout = 15000) fun `the key is in no message, and goes to no other address`() {
        val other = HttpServer.create(InetSocketAddress("127.0.0.1", 0), 0).apply { start() }; var called = false; other.createContext("/") { called = true; it.close() }
        on("/v1/chat/completions") { responseHeaders.add("location", "http://127.0.0.1:${other.address.port}/v1/chat/completions"); say(307, "") }; try { AiClient(AiAccount("$at/v1", "m", "k-12345")).ask(talk) {}; fail() } catch (_: AiError) {}; assertFalse(called); other.stop(0)
        server.removeContext("/v1/chat/completions"); on("/v1/chat/completions") { say(401, """{"error":{"message":"bad key k-12345"}}""") }
        try { AiClient(AiAccount("$at/v1", "m", "k-12345")).ask(talk) {}; fail() } catch (e: AiError) { assertEquals(401, e.status); assertFalse(e.message!!.contains("k-12345")) }
    }
    @Test(timeout = 15000) fun `the list of the models`() { on("/v1/models") { say(200, """{"data":[{"id":"b"},{"id":"text-embed-1"},{"id":"a"}]}""") }; assertEquals(listOf("a", "b"), AiClient.models(AiAccount("$at/v1", "", "k"))) }
    @Test(timeout = 15000) fun `nobody there`() { server.stop(0); try { AiClient(AiAccount("$at/v1", "m", "k")).ask(talk) {}; fail() } catch (e: AiError) { assertEquals(-1, e.status) } }
}
