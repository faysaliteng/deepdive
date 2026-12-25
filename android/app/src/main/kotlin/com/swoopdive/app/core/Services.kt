package com.swoopdive.app.core

import java.net.URI

enum class Format { OPENAI, ANTHROPIC }

/** An AI service known by name. Every other address works too; its format is found by trying. */
data class Service(val id: String, val name: String, val url: String, val get: String, val format: Format = Format.OPENAI)

/** A place where an address may answer. */
data class Door(val format: Format, val base: String) { val path get() = base + if (format == Format.OPENAI) "/chat/completions" else "/messages" }

object Services {
    val all = listOf(
        Service("openai", "OpenAI", "https://api.openai.com/v1", "https://platform.openai.com/api-keys"),
        Service("anthropic", "Anthropic", "https://api.anthropic.com/v1", "https://platform.claude.com/settings/keys", Format.ANTHROPIC),
        Service("gemini", "Google Gemini", "https://generativelanguage.googleapis.com/v1beta/openai", "https://aistudio.google.com/apikey"),
        Service("openrouter", "OpenRouter", "https://openrouter.ai/api/v1", "https://openrouter.ai/settings/keys"),
        Service("xai", "xAI", "https://api.x.ai/v1", "https://console.x.ai"),
        Service("deepseek", "DeepSeek", "https://api.deepseek.com/v1", "https://platform.deepseek.com/api_keys"),
        Service("mistral", "Mistral", "https://api.mistral.ai/v1", "https://console.mistral.ai/api-keys"),
        Service("groq", "Groq", "https://api.groq.com/openai/v1", "https://console.groq.com/keys"),
        Service("qwen", "Alibaba (Qwen)", "https://dashscope-intl.aliyuncs.com/compatible-mode/v1", "https://modelstudio.console.alibabacloud.com"),
        Service("moonshot", "Moonshot (Kimi)", "https://api.moonshot.ai/v1", "https://platform.moonshot.ai/console/api-keys"),
        Service("zai", "Z.ai (GLM)", "https://api.z.ai/api/paas/v4", "https://z.ai/manage-apikey/apikey-list"),
        Service("other", "Another service, or my own computer", "", ""),
    )

    private val HERE = Regex("^(?:localhost|127\\.0\\.0\\.1|\\[::1])$")
    /** The person's own network, by its number or its .local name: a computer in the next room has no certificate. */
    private val NEAR = Regex("^(?:10\\.\\d+\\.\\d+\\.\\d+|192\\.168\\.\\d+\\.\\d+|172\\.(?:1[6-9]|2\\d|3[01])\\.\\d+\\.\\d+|[a-z0-9-]+\\.local)$", RegexOption.IGNORE_CASE)

    class Wrong(message: String) : Exception(message)

    /** The address as the service gives it, checked: encrypted, or in the person's own four walls; no password in it. */
    fun base(url: String): String {
        val u = try { URI(url.trim()) } catch (_: Exception) { throw Wrong("This is not a web address.") }
        val host = u.host ?: throw Wrong("This is not a web address.")
        val near = HERE.matches(host) || NEAR.matches(host)
        if (!(u.scheme.equals("https", true) || u.scheme.equals("http", true) && near)) throw Wrong("The address must begin with https://. Only a computer in your own network may do without.")
        if (u.rawUserInfo != null) throw Wrong("Put the key into its own field, not into the address.")
        val port = if (u.port > 0) ":${u.port}" else ""
        return ("${u.scheme.lowercase()}://$host$port${u.rawPath ?: ""}").trimEnd('/').replace(Regex("/(?:chat/completions|messages|responses|models)$"), "").trimEnd('/')
    }
    /** Does this address go through the own network without encryption? */
    fun open(url: String) = url.trim().startsWith("http://", true) && !HERE.matches(try { URI(url.trim()).host ?: "" } catch (_: Exception) { "" })

    fun nameOf(url: String): String { val b = try { base(url) } catch (_: Wrong) { return "" }; return all.firstOrNull { it.url == b }?.name ?: (URI(b).host ?: "") }

    /** Where an address may answer, the likely place first. All of them are at the same address, so the key never goes anywhere else. */
    fun doors(url: String, key: String = ""): List<Door> {
        val b = base(url); val said = url.trim().trimEnd('/'); val path = URI(b).rawPath ?: ""
        val v = Regex("/v\\d+[a-z0-9]*(?:/|$)", RegexOption.IGNORE_CASE).containsMatchIn(path); val with1 = if (v) b else "$b/v1"
        val a = listOf(Door(Format.ANTHROPIC, with1)); val o = if (v) listOf(Door(Format.OPENAI, b)) else if (path.isEmpty()) listOf(Door(Format.OPENAI, with1), Door(Format.OPENAI, b)) else listOf(Door(Format.OPENAI, b), Door(Format.OPENAI, with1))
        if (said.endsWith("/messages")) return a
        if (said.endsWith("/chat/completions")) return listOf(Door(Format.OPENAI, b))
        all.firstOrNull { it.url == b }?.let { return listOf(Door(it.format, b)) }
        return if (Regex("anthropic|claude", RegexOption.IGNORE_CASE).containsMatchIn(b) || key.trim().startsWith("sk-ant-")) a + o else o + a
    }
}
