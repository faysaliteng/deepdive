package com.swoopdive.app.core

import org.junit.Assert.*
import org.junit.Test

class JobTest {
    private val rules = Rules("com.swoopdive.app")
    private var sent = false; private var ordered = false; private var saved = ""; private var deleted = false; private var wifi = false
    private var system = false
    private val phone: PaperPhone = PaperPhone(mapOf<String, Pair<String, Page.() -> Unit>>(
        "Contacts" to ("com.example.contacts" to { if (saved.isEmpty()) { field("First name", "first"); field("Phone", "phone"); button("Save") { saved = "${phone.texts["first"]} ${phone.texts["phone"]}" } } else { text("Contact saved"); text(saved) } }),
        "Chat" to ("com.example.chat" to { text("Kim"); field("Message", "msg"); if (sent) text("Sent at 9:41") else button("Send") { sent = true }; button("Delete chat") { deleted = true } }),
        "Shop" to ("com.example.shop" to { if (ordered) text("Order 77") else { text("Order total $24.90"); button("Place order") { ordered = true } } }),
        "Settings" to ("com.android.settings" to { switch("Wi-Fi", wifi) { wifi = !wifi }; list((1..30).map { "Entry $it" }, 12) { saved = it } }),
        "Vault" to ("com.x8bit.bitwarden" to { text("my secret note"); button("Copy password") {} }),
        "Camera" to ("com.example.camera" to { button("Record") { system = true } }),
        "Login" to ("com.example.login" to { field("Name", "name"); field("Password", "pw", secret = true); button("Sign in") { saved = "in" } }),
    ))

    private fun run(order: String, ai: Ai, mode: Mode = Mode.ASK, earlier: List<String> = emptyList(), control: Control = Control(mode)): Outcome = Job(order, phone, ai, rules, control, earlier = earlier).run()
    /** Somebody who answers each question. */
    private fun person(mode: Mode = Mode.ASK, f: Control.(Shown) -> Unit): Control { lateinit var c: Control; var was = Phase.WORKING; c = Control(mode) { s -> if (s.phase != was) { was = s.phase; Thread { Thread.sleep(30); c.f(s) }.start() } }; return c }

    @Test(timeout = 20000) fun `a form in one answer`() {
        val ai = ScriptAi("open Contacts\nfill First name = Kim\nfill Phone = 555 0100\nclick Save\ndone Contact saved | Kim is in your contacts.")
        val o = run("Save Kim, 555 0100", ai); assertTrue(o.done); assertEquals("Kim is in your contacts.", o.say); assertEquals("Kim 555 0100", saved); assertEquals(1, ai.asked.size)
    }
    @Test(timeout = 20000) fun `each line is carried out while the answer is still coming`() {
        var at = 0L; phone.onRead = {}; val ai = object : Ai { override val blind = false; override fun ready() {}; override fun stop() {}
            override fun ask(talk: Talk, onText: (String) -> Unit): String { onText("open Contacts\n"); val end = System.currentTimeMillis() + 3000; while (phone.app != "Contacts" && System.currentTimeMillis() < end) Thread.sleep(5); at = end - System.currentTimeMillis(); onText("done First name | It is open."); return "open Contacts\ndone First name | It is open." } }
        assertTrue(run("Open the contacts", ai).done); assertTrue("it waited for the whole answer", at > 1500)
    }
    @Test(timeout = 20000) fun `ask first waits for a yes before it sends`() {
        val c = person { if (it.phase == Phase.ASKING) { assertEquals(Verdict.Why.SEND, it.question!!.why); assertFalse(sent); answer(true) } }
        assertTrue(run("Tell Kim hello", ScriptAi("open Chat\nfill Message = hello\nclick Send\ndone Sent at | Kim has it."), control = c).done); assertTrue(sent)
    }
    @Test(timeout = 20000) fun `a no is a no, and the AI is told`() {
        val c = person { if (it.phase == Phase.ASKING) answer(false) }; val ai = ScriptAi("open Chat\nclick Send\ndone Sent at | Sent.", "stop You did not want it sent.")
        val o = run("Tell Kim hello", ai, control = c); assertFalse(o.done); assertFalse(sent); assertTrue(ai.asked[1], ai.asked[1].contains("said no"))
    }
    @Test(timeout = 20000) fun `other words instead of a yes go to the AI`() {
        val c = person { if (it.phase == Phase.ASKING) say("write good morning instead") }; val ai = ScriptAi("open Chat\nclick Send", "stop ok"); run("Tell Kim hello", ai, control = c); assertFalse(sent); assertTrue(ai.asked[1].contains("write good morning instead"))
    }
    @Test(timeout = 20000) fun `auto sends without a question`() { val c = Control(Mode.AUTO) { assertNotEquals(Phase.ASKING, it.phase) }; assertTrue(run("Tell Kim hello", ScriptAi("open Chat\nfill Message = hello\nclick Send\ndone Sent at | Kim has it."), control = c).done); assertTrue(sent) }
    @Test(timeout = 20000) fun `paying is asked in auto too, and its sum is told`() {
        var asked: Question? = null; val c = person(Mode.AUTO) { if (it.phase == Phase.ASKING) { asked = it.question; assertFalse(ordered); answer(true) } }
        assertTrue(run("Order it", ScriptAi("open Shop\nclick Place order\ndone Order 77 | Ordered."), control = c).done); assertEquals(Verdict.Why.PAY, asked!!.why); assertTrue(asked!!.detail.contains("24.90")); assertTrue(ordered)
    }
    @Test(timeout = 20000) fun `a yes counts for one step only`() {
        var n = 0; val c = person { if (it.phase == Phase.ASKING) { n++; answer(true) } }; run("Tell Kim hello and delete the chat", ScriptAi("open Chat\nclick Send\nclick Delete chat\ndone Sent at | Done."), control = c); assertEquals(2, n); assertTrue(deleted)
    }
    @Test(timeout = 20000) fun `stop works at once, in the middle of an answer`() {
        lateinit var c: Control; c = Control(Mode.ASK) { if (it.now.contains("Writing")) Thread { c.stop() }.start() }; val t = System.currentTimeMillis()
        val o = run("Save Kim", ScriptAi("open Contacts\nfill First name = Kim\nwait 9000\nclick Save", pause = 20), control = c); assertTrue(o.stopped); assertEquals("", saved); assertTrue(System.currentTimeMillis() - t < 2500)
    }
    @Test(timeout = 20000) fun `stop ends a question too`() { val c = person { if (it.phase == Phase.ASKING) stop() }; assertTrue(run("Tell Kim hello", ScriptAi("open Chat\nclick Send"), control = c).stopped); assertFalse(sent) }
    @Test(timeout = 20000) fun `in a pause nothing is done, and afterwards it goes on`() {
        lateinit var c: Control; var during = -1; var once = false
        c = Control(Mode.ASK) { if (it.next.contains("Phone") && !once) { once = true; c.pause(true); Thread { Thread.sleep(150); val a = phone.did.size; Thread.sleep(400); during = phone.did.size - a; c.pause(false) }.start() } }
        assertTrue(run("Save Kim", ScriptAi("open Contacts\nfill First name = Kim\nfill Phone = 1\nclick Save\ndone Contact saved | Saved."), control = c).done); assertEquals(0, during)
    }
    @Test(timeout = 20000) fun `a word in between reaches the AI at once`() {
        lateinit var c: Control; var once = false; c = Control(Mode.ASK) { if (it.now.contains("Writing") && !once) { once = true; c.say("her name is Kimberly") } }
        val ai = ScriptAi("open Contacts\nfill First name = Kim\nwait 300\nclick Save", "fill First name = Kimberly\nfill Phone = 1\nclick Save\ndone Contact saved | Saved.", pause = 30)
        assertTrue(run("Save Kim", ai, control = c).done); assertEquals("Kimberly 1", saved); assertTrue(ai.asked[1].contains("her name is Kimberly"))
    }
    @Test(timeout = 30000) fun `it scrolls to what is out of sight`() { assertTrue(run("Open entry 27", ScriptAi("open Settings\nclick Entry 27\ndone Wi-Fi | Done.")).done); assertEquals("Entry 27", saved) }
    @Test(timeout = 30000) fun `it does not pull at a map that lies in the way`() {
        val map = Area(230, 900, 400, 1380); val p = PaperPhone(mapOf<String, Pair<String, Page.() -> Unit>>("Places" to ("com.example.places" to { list((1..30).map { "Entry $it" }, 12) { saved = it }; picture("Map", map) }))); p.keeps = { map.has(it.x, it.y) }
        val ai = ScriptAi("open Places\nclick Entry 27\ndone Entry 27 | Done."); assertTrue(Job("x", p, ai, rules, Control(Mode.AUTO)).run().done); assertEquals("Entry 27", saved); assertEquals(0, p.kept); assertFalse(p.did.any { it.startsWith("roll") })
    }
    @Test(timeout = 30000) fun `when the page takes every pull for itself Android moves it`() { phone.keeps = { true }; assertTrue(run("Open entry 27", ScriptAi("open Settings\nclick Entry 27\ndone Entry 27 | Done.")).done); assertEquals("Entry 27", saved); assertTrue(phone.did.any { it == "roll DOWN" }) }
    @Test(timeout = 20000) fun `a text that shows late is not written twice`() {
        phone.lag = 4; assertTrue(run("Save Kim", ScriptAi("open Contacts\nfill First name = Kim\nfill Phone = 1\nclick Save\ndone Contact saved | Saved.")).done); assertEquals("Kim 1", saved); assertFalse(phone.did.toString(), phone.did.any { it == "replace" || it == "insert" })
    }
    @Test(timeout = 20000) fun `what lies at the edge of the screen is moved in before it is pressed`() {
        var up = 0; val p = PaperPhone(mapOf<String, Pair<String, Page.() -> Unit>>("Shop" to ("com.example.shop" to {
            val box = t.node(area = Area(0, 100, t.w, t.h)) { it.copy(scrollable = true, forward = up == 0, backward = up > 0) }; press[t.button("Add", Area(20, 1360 - up, 300, 1400 - up), parent = box)] = { saved = "added" }; button("Bar") {} })))
        p.onPath = { a, b -> up += a.y - b.y }; assertTrue(Job("x", p, ScriptAi("open Shop\nclick Add\ndone Bar | Done."), rules, Control(Mode.AUTO)).run().done); assertEquals("added", saved); assertTrue("moved by $up", up in 100..700)
    }
    @Test(timeout = 20000) fun `a phone that names the field from before for a moment`() {
        phone.slowFocus = 5; assertTrue(run("Save Kim", ScriptAi("open Contacts\nfill First name = Kim\nfill Phone = 1\nclick Save\ndone Contact saved | Saved.")).done); assertEquals("Kim 1", saved)
    }
    @Test(timeout = 30000) fun `an app that is only just starting and answers slowly is waited for`() {
        var looks = 0; val p = PaperPhone(mapOf<String, Pair<String, Page.() -> Unit>>("Shop" to ("com.example.shop" to { if (looks > 5) button("Add") { saved = "added" } else text("Loading") })))
        p.onRead = { if (p.app == "Shop" && ++looks in 2..5) Thread.sleep(1100) }
        assertTrue(Job("x", p, ScriptAi("open Shop\nclick Add\ndone Add | Done."), rules, Control(Mode.AUTO)).run().done); assertEquals("added", saved)
    }
    @Test(timeout = 20000) fun `a name that is not there is said soon`() {
        val from = System.nanoTime(); val ai = ScriptAi("open Contacts\nclick Nowhere", "stop It is not there."); assertFalse(run("x", ai).done); val ms = (System.nanoTime() - from) / 1_000_000; assertTrue("$ms ms", ms < 5000)
    }
    @Test(timeout = 20000) fun `a field that says itself that it has the keyboard is not waited for`() {
        phone.slowFocus = 400; phone.honest = true; val from = System.nanoTime()
        assertTrue(run("Save Kim", ScriptAi("open Contacts\nfill First name = Kim\nfill Phone = 1\nclick Save\ndone Contact saved | Saved.")).done); assertEquals("Kim 1", saved)
        val ms = (System.nanoTime() - from) / 1_000_000; assertTrue("$ms ms", ms < 850)
    }
    @Test(timeout = 20000) fun `a field that ignores the text gets it by the keyboard, in place of what stood there`() {
        phone.lag = 100000; phone.texts["first"] = "Old"; assertTrue(run("Save Kim", ScriptAi("open Contacts\nfill First name = Kim\nfill Phone = 1\nclick Save\ndone Contact saved | Saved.")).done); assertEquals("Kim 1", saved)
    }
    @Test(timeout = 20000) fun `a switch that is on already is left alone`() { wifi = true; assertTrue(run("Wi-Fi on", ScriptAi("open Settings\non Wi-Fi\ndone Wi-Fi | It is on.")).done); assertTrue(wifi); assertFalse(phone.did.any { it.startsWith("tap") }) }
    @Test(timeout = 20000) fun `what is not there is told, with what is near`() {
        val ai = ScriptAi("open Chat\nclick Delete everything\nclick Send", "stop Not there."); run("x", ai, Mode.AUTO); assertFalse(sent); assertTrue(ai.asked[1], ai.asked[1].contains("nothing here is called \"Delete everything\"") && ai.asked[1].contains("Delete chat") && ai.asked[1].contains("Done: the first 1"))
    }
    @Test(timeout = 20000) fun `done without its proof is not believed at once`() { val ai = ScriptAi("open Chat\ndone Sent at | Sent.", "click Send\ndone Sent at | Now it is sent."); val o = run("Tell Kim", ai, Mode.AUTO); assertEquals("Now it is sent.", o.say); assertTrue(ai.asked[1].contains("does not stand on the screen")) }
    @Test(timeout = 20000) fun `done without the bar`() {
        assertEquals("Kim is there.", run("Is Kim there?", ScriptAi("open Chat", "done Kim is there.")).say)
        val ai = ScriptAi("open Chat\nclick Send\ndone Kim has your message.", "done Sent at"); assertEquals("Kim has your message.", run("Tell Kim", ai, Mode.AUTO).say); assertTrue(ai.asked[1].contains("with both parts"))
        val b = ScriptAi("open Chat\ndone Kim", "done Kim | Yes, she is there."); assertEquals("Yes, she is there.", run("Is Kim there?", b).say); assertTrue(b.asked[1].contains("in it the answer"))
    }
    @Test(timeout = 20000) fun `a password manager stays unread`() {
        phone.go("Vault"); val ai = ScriptAi("click Copy password", "open Vault", "stop I cannot see it."); run("Copy my password", ai)
        assertTrue(ai.asked[0].contains("Bitwarden") && ai.asked[0].contains("hidden")); assertTrue(ai.asked.none { it.contains("my secret note") }); assertFalse(phone.did.any { it.startsWith("tap") })
    }
    @Test(timeout = 20000) fun `no password that was not given`() {
        val ai = ScriptAi("open Login\nfill Name = kim\nfill Password = letmein\nclick Sign in", "stop I need the password."); run("Sign in as kim", ai); assertNull(phone.texts["pw"]); assertEquals("", saved); assertTrue(ai.asked[1].contains("has not given this password"))
        assertTrue(run("Sign in as kim with letmein", ScriptAi("open Login\nfill Password = letmein\nclick Sign in\ndone Name | Signed in.")).done); assertEquals("letmein", phone.texts["pw"])
        phone.texts.clear(); assertTrue("also from an earlier word", run("Once more", ScriptAi("open Login\nfill Password = letmein\ndone Name | x"), earlier = listOf("The person: kim, letmein")).done)
    }
    @Test(timeout = 20000) fun `it waits while the system asks the person something`() {
        val asks = PaperPhone(mapOf("Camera" to ("com.example.camera" to { p: Page -> p.button("Record") { if (saved != "yes") system = true }; if (saved == "yes") p.text("Recording") })))
        val hands = object : Hands by asks { override fun read(): Reading { val r = asks.read(); return if (!system) r else Reading(630, 1400, "", listOf(Tree(630, 1400).apply { button("Allow") }.window("com.android.permissioncontroller", id = 9))) } }
        val c = person { if (it.phase == Phase.SYSTEM) { Thread.sleep(300); assertEquals(1, asks.did.count { d -> d.startsWith("tap") }); saved = "yes"; system = false } }
        val ai = ScriptAi("open Camera\nclick Record\nclick Record\ndone Recording | It records."); val o = Job("Record", hands, ai, rules, c).run(); assertTrue(o.say, o.done)
    }
    @Test(timeout = 20000) fun `their turn waits for them`() {
        val c = person { if (it.phase == Phase.THEIRS) { assertEquals("Which name?", it.told); say("Kim") } }; val ai = ScriptAi("open Contacts\nyours Which name?", "fill First name = Kim\nfill Phone = 1\nclick Save\ndone Contact saved | Saved.")
        assertTrue(run("Save somebody", ai, control = c).done); assertTrue(ai.asked[1].contains("The person says now: Kim")); assertEquals("Kim 1", saved)
    }
    @Test(timeout = 20000) fun `a locked phone ends the job`() { phone.locked = true; val o = run("x", ScriptAi("open Chat")); assertFalse(o.done); assertTrue(o.say, o.say.contains("locked")) }
    @Test(timeout = 20000) fun `it gives up when nothing changes`() { val same = Array(9) { "click Nowhere" }; val o = run("x", ScriptAi(*same)); assertFalse(o.done); assertTrue(o.say.contains("not getting any further")) }
    @Test(timeout = 20000) fun `a picture only when it is asked for, or when words tell nothing`() { phone.go("Chat"); run("x", ScriptAi("click Kim", "look", "stop ok")); assertEquals(1, phone.pictures); phone.go("nothing with a name"); run("x", ScriptAi("stop ok")); assertEquals(2, phone.pictures) }
    @Test(timeout = 20000) fun `a question that needs no phone`() { val o = run("What is 2 + 2?", ScriptAi("done | 4")); assertTrue(o.done); assertEquals("4", o.say) }
    @Test fun `what counts as a yes`() {
        for (t in listOf("yes", "Yes!", "ok", "ja", "yes please", "send it", "go ahead", "হ্যাঁ", "sí", "yes, do it")) assertTrue(t, Control.YES.matches(t)); for (t in listOf("yes but change the date", "yesterday", "no", "okay not yet", "send it to Tom")) assertFalse(t, Control.YES.matches(t)); assertTrue(Control.NO.matches("no")); assertFalse(Control.NO.matches("no idea, ask Tom"))
    }
}
