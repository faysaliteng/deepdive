package com.swoopdive.app.core

import org.json.JSONObject
import org.junit.Assert.*
import org.junit.Test

class ServicesTest {
    private fun wrong(u: String) { try { Services.base(u); fail(u) } catch (_: Services.Wrong) {} }
    @Test fun `addresses are encrypted, or in the own network`() {
        assertEquals("https://api.openai.com/v1", Services.base("https://api.openai.com/v1/chat/completions")); assertEquals("http://192.168.1.20:11434", Services.base(" http://192.168.1.20:11434/ ")); assertEquals("http://desk.local:1234/v1", Services.base("http://desk.local:1234/v1"))
        wrong("http://api.example.com/v1"); wrong("ftp://x.y"); wrong("hello"); wrong("https://me:key@example.com"); wrong("http://192.168.1.20.example.com")
    }
    @Test fun `the format is found by the address or by trying`() {
        assertEquals(listOf(Door(Format.ANTHROPIC, "https://api.anthropic.com/v1")), Services.doors("https://api.anthropic.com/v1")); assertEquals("https://api.openai.com/v1/chat/completions", Services.doors("https://api.openai.com/v1").single().path)
        val d = Services.doors("https://ai.example.com"); assertEquals(Format.OPENAI, d[0].format); assertTrue(d.any { it.format == Format.ANTHROPIC }); assertTrue(d.all { it.path.startsWith("https://ai.example.com/") })
        assertEquals(Format.ANTHROPIC, Services.doors("https://ai.example.com/v1", "sk-ant-x")[0].format)
    }
    @Test fun `the key stands in the header and nowhere else`() {
        val t = Talk("system").apply { user("said", "screen", Picture("QUJD", 10, 20)) }
        for (d in listOf(Door(Format.OPENAI, "https://x.y/v1"), Door(Format.ANTHROPIC, "https://x.y/v1"))) { assertTrue(Formats.headers(d, "the-key").values.any { it.contains("the-key") }); assertFalse(Formats.body(d.format, "m", t, Bend()).toString().contains("the-key")) }
        assertFalse(AiAccount("https://x.y", "m", "the-key").toString().contains("the-key"))
    }
    @Test fun `both formats hold the words, the screen and the picture`() {
        val t = Talk("be brief").apply { user("done one", "Screen 1", Picture("QUJD", 10, 20)) }
        val o = Formats.body(Format.OPENAI, "m", t, Bend()); assertTrue(o.getBoolean("stream")); val om = o.getJSONArray("messages"); assertEquals("system", om.getJSONObject(0).getString("role")); assertTrue(om.toString().contains("data:image") && om.toString().contains("Screen 1") && om.toString().contains("done one"))
        val a = Formats.body(Format.ANTHROPIC, "m", t, Bend()); assertTrue(a.get("system").toString().contains("be brief")); assertTrue(a.has("max_tokens")); val am = a.getJSONArray("messages"); assertEquals("user", am.getJSONObject(0).getString("role")); assertTrue(am.toString().contains("base64") && am.toString().contains("Screen 1"))
    }
    @Test fun `pieces of a stream`() {
        assertEquals("cli", Formats.read(Format.OPENAI, JSONObject("""{"choices":[{"delta":{"content":"cli"}}]}""").toString())); assertEquals("", Formats.read(Format.OPENAI, """{"choices":[],"usage":{"total_tokens":3}}""")); assertEquals("", Formats.read(Format.OPENAI, """{"choices":[{"delta":{"reasoning_content":"hmm"}}]}"""))
        assertEquals("ck", Formats.read(Format.ANTHROPIC, """{"type":"content_block_delta","index":0,"delta":{"type":"text_delta","text":"ck"}}""")); assertEquals("", Formats.read(Format.ANTHROPIC, """{"type":"message_start","message":{}}"""))
        try { Formats.read(Format.OPENAI, """{"error":{"message":"busy","code":529}}"""); fail() } catch (_: AiError) {}
    }
}
