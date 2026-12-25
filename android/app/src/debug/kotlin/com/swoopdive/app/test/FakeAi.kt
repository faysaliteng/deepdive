package com.swoopdive.app.test

import android.content.Context
import android.util.Log
import org.json.JSONArray
import org.json.JSONObject
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket

/**
 * For tests on a phone that reaches no real AI: a small server in the app itself, on the phone's own address only. It speaks the format of OpenAI and writes
 * its answers from a script, line by line, with a pause between the lines. It also hands out the test page. It is in no other build than this one.
 */
object FakeAi {
    const val PORT = 8799; const val TAG = "SwoopDiveTest"
    val url get() = "http://127.0.0.1:$PORT/v1"
    private val answers = ArrayDeque<String>()
    @Volatile var gap = 250L
    private var server: ServerSocket? = null

    /** Answers are parted by a line of three dashes. */
    fun script(t: String) = synchronized(answers) { answers.clear(); answers.addAll(t.split(Regex("\\n---\\n"))) }
    private fun next(asked: String): String = if (asked.contains("Write the word: ready")) "ready" else synchronized(answers) { answers.removeFirstOrNull() } ?: "stop The script is at its end."

    @Synchronized fun start(c: Context) {
        if (server != null) return
        val s = ServerSocket(PORT, 20, InetAddress.getByName("127.0.0.1")); server = s
        Thread({ while (true) { val x = s.accept(); Thread({ try { x.use { serve(c, it) } } catch (e: java.io.IOException) { Log.i(TAG, "hung up") } }, "fake-ai").start() } }, "fake-ai-server").apply { isDaemon = true }.start()
    }
    private fun serve(c: Context, x: Socket) {
        val i = x.getInputStream(); fun line(): String { val b = StringBuilder(); while (true) { val n = i.read(); if (n < 0 || n == 10) break; if (n != 13) b.append(n.toChar()) }; return b.toString() }
        val first = line().split(' '); if (first.size < 2) return
        var long = 0; while (true) { val h = line(); if (h.isEmpty()) break; if (h.startsWith("content-length:", true)) long = h.substringAfter(':').trim().toInt() }
        val body = ByteArray(long); var n = 0; while (n < long) { val k = i.read(body, n, long - n); if (k < 0) break; n += k }
        val o = x.getOutputStream(); fun send(t: String) { o.write(t.toByteArray()); o.flush() }
        if (first[0] == "GET" && first[1] == "/v1/models") return send("HTTP/1.1 200 OK\r\ncontent-type: application/json\r\nconnection: close\r\n\r\n{\"data\":[{\"id\":\"script\"}]}")
        if (first[0] == "GET") { val page = if (first[1].startsWith("/favicon")) "" else c.assets.open("test.html").reader().readText(); return send("HTTP/1.1 200 OK\r\ncontent-type: text/html; charset=utf-8\r\nconnection: close\r\n\r\n$page") }
        val m = JSONObject(String(body)).getJSONArray("messages"); val last = m.getJSONObject(m.length() - 1).get("content")
        val asked = if (last is JSONArray) (0 until last.length()).joinToString("\n") { val p = last.getJSONObject(it); if (p.getString("type") == "text") p.getString("text") else "[a picture, ${p.getJSONObject("image_url").getString("url").length} letters]" } else last.toString()
        asked.lines().forEach { Log.i(TAG, "AI is told: $it") }
        send("HTTP/1.1 200 OK\r\ncontent-type: text/event-stream\r\nconnection: close\r\n\r\n")
        for (l in next(asked).split("\n")) {
            Log.i(TAG, "AI writes: $l")
            send("data: " + JSONObject().put("choices", JSONArray().put(JSONObject().put("index", 0).put("delta", JSONObject().put("content", l + "\n")))) + "\n\n"); Thread.sleep(gap)
        }
        send("data: [DONE]\n\n")
    }
}
