package com.swoopdive.app.core

/** Small screens made by hand, for the tests. */
class Tree(val w: Int = 400, val h: Int = 800) {
    val nodes = ArrayList<Node>(); private var y = 60
    init { nodes += Node(0, -1, "android.widget.FrameLayout", area = Area(0, 0, w, h)) }
    private fun next(tall: Int) = Area(20, y, w - 20, y + tall).also { y += tall + 10 }
    fun add(n: Node): Int { val id = nodes.size; nodes += n.copy(id = id); return id }
    fun node(cls: String = "android.view.View", parent: Int = 0, area: Area = next(40), f: (Node) -> Node = { it }) = add(f(Node(0, parent, cls, area = area)))
    fun text(t: String, area: Area = next(30), parent: Int = 0) = node("android.widget.TextView", parent, area) { it.copy(text = t) }
    fun button(t: String, area: Area = next(40), id: String = "", on: Boolean = true, parent: Int = 0) = node("android.widget.Button", parent, area) { it.copy(text = t, clickable = true, viewId = id, enabled = on) }
    fun field(hint: String, text: String = "", secret: Boolean = false, focused: Boolean = false, area: Area = next(40), id: String = "") = node("android.widget.EditText", 0, area) { it.copy(hint = hint, text = if (secret) "" else text, filled = text.isNotEmpty(), password = secret, editable = true, clickable = true, focused = focused, viewId = id) }
    /** A row as the settings of Android have it: words and a switch, and the row is what is pressed. */
    fun switchRow(t: String, more: String, on: Boolean): Int { val a = next(60); val r = node("android.widget.LinearLayout", 0, a) { it.copy(clickable = true) }; text(t, Area(a.l, a.t, a.l + 200, a.t + 28), r); if (more.isNotEmpty()) text(more, Area(a.l, a.t + 30, a.l + 200, a.b), r); node("android.widget.Switch", r, Area(a.r - 50, a.t + 10, a.r, a.b - 10)) { it.copy(checkable = true, checked = on) }; return r }
    fun window(pkg: String = "com.example.app", title: String = "", activity: String = "", active: Boolean = true, area: Area = Area(0, 0, w, h), id: Int = 1, system: Boolean = false) = Window(id, title, pkg, area, nodes.toList(), active, system, activity)
    fun screen(pkg: String = "com.example.app", title: String = "", activity: String = "", app: String = "Example") = ScreenReader.read(Reading(w, h, app, listOf(window(pkg, title, activity))))
}
fun tree(f: Tree.() -> Unit) = Tree().apply(f)
