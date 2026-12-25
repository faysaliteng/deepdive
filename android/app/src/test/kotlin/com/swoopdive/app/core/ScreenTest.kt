package com.swoopdive.app.core

import org.junit.Assert.*
import org.junit.Test

class ScreenTest {
    private fun one(s: Screen, name: String, field: Boolean = false): Thing { val f = Names.find(s, name, field); assertTrue("$name: $f", f is Names.Found.One); return (f as Names.Found.One).thing }

    @Test fun `a row of the settings is one switch with its words`() {
        val s = tree { switchRow("Bluetooth", "Not connected", false); switchRow("NFC", "", true) }.screen()
        assertEquals(2, s.things.size); val b = one(s, "Bluetooth"); assertEquals(Kind.SWITCH, b.kind); assertEquals(false, b.on); assertEquals("Not connected", b.more); assertEquals(true, one(s, "NFC").on)
        assertEquals("\"Bluetooth\" switch off (Not connected) ${b.x},${b.y}", b.line)
    }
    @Test fun `an exact name comes before one that only holds it, and a control before a text`() {
        val s = tree { text("Save"); button("Save as copy"); button("Save") }.screen(); val t = one(s, "save"); assertEquals("Save", t.name); assertEquals(Kind.BUTTON, t.kind)
        assertEquals("Save as copy", one(s, "Save as").name); assertTrue(Names.find(s, "Sav") is Names.Found.None)
    }
    @Test fun `two of the same name are both told`() { val f = Names.find(tree { button("Edit"); button("Edit") }.screen(), "Edit"); assertEquals(2, (f as Names.Found.Many).things.size) }
    @Test fun `a button in a row of the same name is the button`() { val t = tree { val r = node(area = Area(0, 100, 400, 200)) { it.copy(clickable = true, desc = "Play") }; button("Play", Area(300, 120, 380, 180), parent = r) }; assertEquals(340, one(t.screen(), "Play").x) }
    @Test fun `fields by hint, by label above and by label beside`() {
        val s = tree { field("First name"); text("E-mail:"); field(""); text("Phone", Area(10, 300, 90, 330)); field("", area = Area(100, 296, 380, 336)) }.screen()
        assertEquals("First name", one(s, "first name", true).name); assertTrue(one(s, "E-mail", true).field); assertEquals(316, one(s, "Phone", true).y); assertTrue(Names.find(s, "Street", true) is Names.Found.None)
    }
    @Test fun `a list to pick from by its label, with what is picked`() {
        val t = Tree(); t.text("Size"); t.node("android.widget.Spinner") { it.copy(text = "S", clickable = true) }; t.text("Far away", Area(20, 500, 380, 530)); val s = t.screen()
        val p = s.things.single { it.kind == Kind.PICK }; assertEquals("Size", p.name); assertEquals("S", p.value); assertTrue(p.line, p.line.startsWith("\"Size\" list to pick from = \"S\"")); assertEquals(p, (Names.find(s, "Size") as Names.Found.One).thing); assertEquals(p, (Names.find(s, "S") as Names.Found.One).thing)
        val u = Tree(); u.text("Mobile", parent = u.node("android.widget.Spinner") { it.copy(clickable = true) }); assertEquals("Mobile", u.screen().things.single().name)
    }
    @Test fun `a label leads to the list below it only when a list is meant`() {
        val t = Tree(); t.text("Size"); t.button("S"); t.button("Save"); val s = t.screen()
        assertEquals("S", (Names.findPick(s, "Size") as Names.Found.One).thing.name); assertEquals(Kind.TEXT, (Names.find(s, "Size") as Names.Found.One).thing.kind); assertEquals("Save", (Names.findPick(s, "Save") as Names.Found.One).thing.name)
    }
    @Test fun `a field by the label that stands in it`() {
        val t = Tree(); t.field("").let { f -> t.text("First name", Area(30, 66, 120, 90), f) }; t.field("", "Lind").let { f -> t.text("Last name", Area(30, 112, 120, 124), f); t.text("Lind", Area(30, 126, 120, 146), f) }; val s = t.screen()
        assertEquals(listOf("First name", "Last name"), s.things.filter { it.field }.map { it.name }); assertEquals("Lind", s.things.first { it.name == "Last name" }.value); assertTrue(Names.find(s, "First name", true) is Names.Found.One)
    }
    @Test fun `a password is never read`() { val s = tree { field("Password", "secret-1", secret = true) }.screen(); val t = s.things.single(); assertEquals(Kind.PASSWORD, t.kind); assertEquals("(filled in, not shown)", t.value); assertFalse(ScreenTalk().tell(s).contains("secret-1")) }
    @Test fun `what lies under a question cannot be used`() {
        val page = tree { button("Behind") }.window(active = false, id = 1); val ask = Tree().apply { button("OK", Area(100, 300, 200, 340)) }.window(id = 2, area = Area(50, 250, 350, 450))
        val s = ScreenReader.read(Reading(400, 800, "Example", listOf(ask, page))); assertEquals(listOf("OK"), s.things.map { it.name })
    }
    @Test fun `a list that hangs open counts together with the page`() {
        val list = Tree().apply { button("Large") }.window(active = false, id = 2, area = Area(20, 100, 300, 300)); val page = tree { button("Size") }.window(id = 1)
        assertEquals(listOf("Large", "Size"), ScreenReader.read(Reading(400, 800, "Example", listOf(list, page))).things.map { it.name })
    }
    @Test fun `a button without a name says what the app calls it`() { val s = tree { button("", id = "com.x:id/fab_addAlarm") }.screen(); assertEquals("fab add alarm", s.things[0].viewId); assertTrue(s.things[0].line.contains("the app calls it fab add alarm")); one(s, "fab add alarm") }
    @Test fun `the words on the screen, also with other dashes`() { val s = tree { text("Total: 12,50 €"); switchRow("Wi‑Fi", "", true) }.screen(); assertTrue(s.shows("total: 12,50 €")); assertTrue(s.shows("Total 12,50")); assertFalse(s.shows("Total 13")); assertFalse(s.shows("")) }
    @Test fun `first the whole, then only what is different`() {
        val talk = ScreenTalk(); val names = (1..12).map { "Row $it" }
        fun s(on: Boolean, more: Boolean) = tree { names.forEach { button(it) }; switchRow("Wi-Fi", "", on); if (more) text("Saved") }.screen()
        val a = talk.tell(s(false, false)); assertTrue(a, a.contains("all of it") && a.contains("Row 7"))
        val b = talk.tell(s(true, true)); assertTrue(b, b.contains("only what is different") && b.contains("~ \"Wi-Fi\" switch on") && b.contains("+ text = \"Saved\"") && !b.contains("Row 7"))
        assertTrue(talk.tell(s(true, true)).contains("nothing is different")); talk.anew(); assertTrue(talk.tell(s(true, true)).contains("all of it"))
    }
    @Test fun `places of the picture and of the screen`() { val u = Units(1080, 2400); assertEquals(630, u.w); assertEquals(1400, u.h); assertEquals(540f, u.real(u.told(540)), 1.5f); val small = Units(720, 1280); assertEquals(720, small.w) }
}
