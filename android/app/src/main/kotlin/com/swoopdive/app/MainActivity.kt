package com.swoopdive.app

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.AlertDialog
import android.content.Intent
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.text.Editable
import android.text.InputType
import android.text.TextWatcher
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.widget.EditText
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.Switch
import android.widget.TextView
import com.swoopdive.app.core.*
import com.swoopdive.app.phone.Glass
import com.swoopdive.app.phone.HandsService
import com.swoopdive.app.phone.Notice
import com.swoopdive.app.phone.Prefs
import com.swoopdive.app.phone.Voice

/** The one page of the app: what it needs and why, then the AI, then the job. Nothing works before the person has said yes here. */
class MainActivity : Activity() {
    private lateinit var prefs: Prefs
    private lateinit var page: LinearLayout
    private var refused = false; private var result = ""; private var resultGood = true; private var trying = false
    private val desk get() = HandsService.live?.desk

    override fun onCreate(b: Bundle?) {
        super.onCreate(b); prefs = Prefs(this)
        page = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        val scroll = ScrollView(this).apply { isFillViewport = true; clipToPadding = false; addView(page, ViewGroup.LayoutParams(-1, -2)) }
        val root = FrameLayout(this).apply { background = Glass.Pane(0f, true); addView(scroll, FrameLayout.LayoutParams(-1, -1)) }
        root.setOnApplyWindowInsetsListener { _, i ->
            val s = i.getInsets(WindowInsets.Type.systemBars() or WindowInsets.Type.displayCutout() or WindowInsets.Type.ime())
            // With the keyboard the page itself gets smaller, so that the field one writes in comes into view.
            val keys = i.isVisible(WindowInsets.Type.ime()); root.setPadding(s.left, s.top, s.right, if (keys) s.bottom else 0)
            scroll.setPadding(dp(20f), dp(14f), dp(20f), (if (keys) 0 else s.bottom) + dp(20f)); WindowInsets.CONSUMED
        }
        window.setDecorFitsSystemWindows(false); setContentView(root); microphone(intent)
    }
    override fun onNewIntent(i: Intent) { super.onNewIntent(i); microphone(i) }
    private fun microphone(i: Intent) { if (i.getBooleanExtra(MIC, false)) { i.removeExtra(MIC); if (prefs.agreed && !Voice.allowed(this)) requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 1) } }
    override fun onRequestPermissionsResult(code: Int, p: Array<out String>, r: IntArray) { super.onRequestPermissionsResult(code, p, r); if (code == 3) return waits?.let { waits = null; begin(it) } ?: Unit; if (r.isEmpty() || r[0] != 0) if (!shouldShowRequestPermissionRationale(p.firstOrNull() ?: return)) info(); draw() }
    override fun onResume() { super.onResume(); HandsService.onLive = { runOnUiThread { draw() } }; draw() }
    override fun onPause() { super.onPause(); HandsService.onLive = null }

    private fun dp(v: Float) = Glass.dp(this, v)
    private fun text(t: CharSequence, size: Float = 15f, color: Int = Glass.INK, bold: Boolean = false) = TextView(this).apply { text = t; textSize = size; setTextColor(color); setLineSpacing(0f, 1.12f); if (bold) typeface = Typeface.create("sans-serif-medium", Typeface.NORMAL) }
    private fun title(id: Int) = text(getString(id), 17.5f, Glass.INK, true).apply { isAccessibilityHeading = true }
    private fun soft(id: Int) = text(getString(id), 14f, Glass.SOFT)
    private val asButton = object : View.AccessibilityDelegate() { override fun onInitializeAccessibilityNodeInfo(h: View, i: android.view.accessibility.AccessibilityNodeInfo) { super.onInitializeAccessibilityNodeInfo(h, i); i.className = "android.widget.Button" } }
    private fun button(id: Int, look: Glass.Look, small: Boolean = false, f: () -> Unit) = TextView(this).apply { setText(id); isClickable = true; isFocusable = true; Glass.dress(this, look, small); setOnClickListener { f() }; accessibilityDelegate = asButton }
    private fun ViewGroup.put(v: View, top: Float = 0f, wide: Boolean = true) = apply { addView(v, LinearLayout.LayoutParams(if (wide) -1 else -2, -2).apply { topMargin = dp(top) }) }
    private fun card(top: Float = 14f, f: LinearLayout.() -> Unit) = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; background = Glass.card(context); setPadding(dp(16f), dp(14f), dp(16f), dp(16f)); f() }.also { page.put(it, top) }
    private fun row(vararg v: View) = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL; v.forEachIndexed { i, x -> addView(x, LinearLayout.LayoutParams(-2, -2).apply { if (i > 0) marginStart = dp(8f) }) } }
    private fun field(hint: Int, value: String, type: Int) = EditText(this).apply { setHint(hint); setText(value); inputType = type; setTextColor(Glass.INK); setHintTextColor(Glass.SOFT); textSize = 15.5f; background = Glass.field(context); setPadding(dp(13f), dp(11f), dp(13f), dp(11f)) }
    private fun label(id: Int, of: View) = text(getString(id), 13f, Glass.SOFT).apply { if (of.id == View.NO_ID) of.id = View.generateViewId(); labelFor = of.id }

    /** What is typed and not saved yet, by its field: the page may be drawn anew at any time. */
    private val drafts = HashMap<Int, String>()
    private fun EditText.draft(of: Int) = apply { drafts[of]?.let { if (it != text.toString()) setText(it) }; addTextChangedListener(object : TextWatcher { override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {} override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {} override fun afterTextChanged(s: Editable?) { drafts[of] = s.toString() } }) }

    private fun draw() {
        page.removeAllViews()
        if (!prefs.agreed) return first()
        val on = HandsService.live != null; val left = (if (on) 0 else 1) + (if (prefs.ready) 0 else 1)
        page.put(head()); page.put(text(getString(when { desk?.working == true -> R.string.works_now; left == 0 -> R.string.ready; left == 1 -> R.string.one_left; else -> R.string.not_ready }), 23f, Glass.INK, true), 14f)
        if (left == 0) job()
        access(on); ai(); manner(); extras(); foot()
    }
    private fun head() = row(ImageView(this).apply { setImageResource(R.drawable.ic_logo); layoutParams = ViewGroup.LayoutParams(dp(30f), dp(30f)) }, text(getString(R.string.app_name), 18f, Glass.INK, true))

    /** What it needs and why stands here by itself, before anything can be switched on, and only a press on "I agree" goes on. */
    private fun first() {
        page.put(head()); page.put(text(getString(R.string.hello), 28f, Glass.INK, true), 18f); page.put(text(getString(R.string.hello_text), 16f, Glass.SOFT), 6f)
        page.put(title(R.string.tell_title), 20f)
        for ((a, b) in listOf(R.string.tell_access_title to R.string.tell_access, R.string.tell_ai_title to R.string.tell_ai, R.string.tell_not_title to R.string.tell_not)) card(10f) { put(text(getString(a), 15.5f, Glass.SEA, true)); put(text(getString(b), 15f), 4f) }
        page.put(button(R.string.agree, Glass.Look.MAIN) { prefs.agreed = true; refused = false; draw() }, 18f)
        page.put(button(R.string.not_now, Glass.Look.PLAIN) { refused = true; draw() }, 10f)
        if (refused) page.put(text(getString(R.string.not_agreed), 15f, Glass.ASK), 12f)
        page.put(button(R.string.privacy, Glass.Look.QUIET, true) { read(R.string.privacy, R.raw.privacy) }, 8f)
    }

    private fun job() = card {
        val f = field(R.string.order_hint, "", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_CAP_SENTENCES or InputType.TYPE_TEXT_FLAG_MULTI_LINE).apply { minLines = 2; maxLines = 5; gravity = Gravity.TOP }.draft(R.string.order_hint)
        put(f); put(row(button(R.string.start, Glass.Look.MAIN) { val t = f.text.toString(); if (t.isNotBlank()) { hideKeyboard(f); f.setText(""); begin(t) } }, button(R.string.open_box, Glass.Look.PLAIN) { hideKeyboard(f); desk?.open(); moveTaskToBack(true) }), 10f)
        put(soft(R.string.open_box_text), 10f)
    }
    private var waits: String? = null
    /** Before the first job Android asks whether the notice may be shown. Whatever the answer is, the job begins; the box stands in any case. */
    private fun begin(t: String) {
        if (!Notice.allowed(this) && !prefs.askedNotice) { prefs.askedNotice = true; waits = t; return requestPermissions(arrayOf("android.permission.POST_NOTIFICATIONS"), 3) }
        desk?.start(t); moveTaskToBack(true)
    }
    private fun hideKeyboard(v: View) = getSystemService(android.view.inputmethod.InputMethodManager::class.java).hideSoftInputFromWindow(v.windowToken, 0)

    private fun state(on: Boolean) = text(if (on) "✓" else "○", 17f, if (on) Glass.GOOD else Glass.ASK).apply { importantForAccessibility = View.IMPORTANT_FOR_ACCESSIBILITY_NO }
    private fun access(on: Boolean) = card {
        put(row(state(on), title(R.string.step_access)))
        val idle = !on && HandsService.switchedOn(context)
        put(soft(if (on) R.string.step_access_on else if (idle) R.string.step_access_idle else R.string.step_access_off), 6f)
        put(button(R.string.open_access, if (on) Glass.Look.PLAIN else Glass.Look.MAIN, on) { startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }, 10f, !on)
        if (!on && !idle) { put(soft(R.string.step_access_blocked), 12f); put(button(R.string.open_info, Glass.Look.PLAIN, true) { info() }, 8f, false) }
    }
    private fun info() = startActivity(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", packageName, null)))

    private fun ai() = card {
        put(row(state(prefs.ready), title(R.string.step_ai))); put(soft(R.string.step_ai_text), 6f)
        val known = Services.all.firstOrNull { it.id == prefs.service }
        val which = button(R.string.service, Glass.Look.PLAIN) { choose() }.apply { text = known?.name ?: getString(R.string.service); gravity = Gravity.START or Gravity.CENTER_VERTICAL }
        put(label(R.string.service, which), 12f); put(which, 4f)
        if (known == null) return@card
        val plain = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_FLAG_NO_SUGGESTIONS
        val address = field(R.string.address_hint, prefs.url, plain or InputType.TYPE_TEXT_VARIATION_URI).draft(R.string.address)
        if (known.url.isEmpty()) {
            put(label(R.string.address, address), 12f); put(address, 4f)
            val warn = text(getString(R.string.no_encryption), 13.5f, Glass.ASK); warn.visibility = if (Services.open(address.text.toString())) View.VISIBLE else View.GONE; put(warn, 6f)
            address.addTextChangedListener(object : TextWatcher { override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {} override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {} override fun afterTextChanged(s: Editable?) { warn.visibility = if (Services.open(s.toString())) View.VISIBLE else View.GONE } })
        }
        val key = field(if (prefs.vault.has) R.string.key_kept else R.string.key_hint, "", InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD).apply { importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_NO; imeOptions = android.view.inputmethod.EditorInfo.IME_FLAG_NO_PERSONALIZED_LEARNING; typeface = Typeface.DEFAULT }.draft(R.string.key)
        put(label(R.string.key, key), 12f); put(key, 4f)
        if (known.get.isNotEmpty()) put(button(R.string.get_key, Glass.Look.QUIET, true) { web(known.get) }, 2f, false)
        val model = field(R.string.model_hint, prefs.model, plain).draft(R.string.model); put(label(R.string.model, model), 10f); put(model, 4f)
        put(button(R.string.models, Glass.Look.QUIET, true) { if (keep(known, address, key, model)) list() }, 2f, false)
        put(button(if (trying) R.string.trying else R.string.save_and_try, Glass.Look.MAIN) { if (!trying && keep(known, address, key, model)) attempt() }, 12f)
        if (result.isNotEmpty()) put(text(result, 14.5f, if (resultGood) Glass.GOOD else Glass.BAD).apply { accessibilityLiveRegion = View.ACCESSIBILITY_LIVE_REGION_POLITE }, 10f)
        if (prefs.vault.has) put(button(R.string.forget_key, Glass.Look.QUIET, true) { prefs.vault.put(""); says(R.string.forgotten, true) }, 6f, false)
    }
    private fun says(id: Int, good: Boolean) { result = getString(id); resultGood = good; draw() }
    private fun choose() = AlertDialog.Builder(this).setTitle(R.string.service).setItems(Services.all.map { it.name }.toTypedArray()) { _, i ->
        val s = Services.all[i]; if (s.id != prefs.service) { prefs.service = s.id; prefs.url = s.url; prefs.model = ""; prefs.vault.put(""); result = ""; drafts.clear() } // a key belongs to one service and never goes to another
        draw()
    }.show()
    private fun keep(s: Service, address: EditText, key: EditText, model: EditText): Boolean {
        val url = s.url.ifEmpty { address.text.toString().trim() }
        val base = try { Services.base(url) } catch (e: Services.Wrong) { result = e.message ?: ""; resultGood = false; draw(); return false }
        val typed = key.text.toString().trim()
        if (typed.isEmpty() && prefs.url.isNotEmpty() && base != (try { Services.base(prefs.url) } catch (_: Services.Wrong) { "" })) prefs.vault.put("") // the old key was for the old address
        prefs.url = url; prefs.model = model.text.toString().trim(); if (typed.isNotEmpty()) prefs.vault.put(typed)
        drafts.remove(R.string.address); drafts.remove(R.string.key); drafts.remove(R.string.model); hideKeyboard(model); return true
    }
    private fun attempt() {
        if (prefs.model.isEmpty()) return says(R.string.need_model, false)
        trying = true; result = ""; draw(); val a = prefs.account()
        Thread({
            val t = try { AiClient(a) { d -> prefs.door = d }.ask(Talk("You check whether you can be reached. Answer with one word.").apply { user("Write the word: ready", "") }) {}.trim() to null } catch (e: Exception) { "" to (e.message ?: e.javaClass.simpleName) }
            runOnUiThread { trying = false; resultGood = t.second == null && t.first.isNotEmpty(); result = t.second ?: if (t.first.contains("ready", true)) getString(R.string.it_works) else getString(R.string.it_answered_oddly, t.first.take(80)); draw() }
        }, "swoopdive-try").start()
    }
    private fun list() {
        val a = prefs.account(); trying = true; result = ""; draw()
        Thread({
            val (l, wrong) = try { AiClient.models(a) to null } catch (e: Exception) { emptyList<String>() to (e.message ?: e.javaClass.simpleName) }
            runOnUiThread { trying = false; if (wrong != null || l.isEmpty()) { result = wrong ?: ""; resultGood = false }; draw(); if (l.isNotEmpty() && !isFinishing) AlertDialog.Builder(this).setTitle(R.string.model).setItems(l.toTypedArray()) { _, i -> prefs.model = l[i]; drafts.remove(R.string.model); draw() }.show() }
        }, "swoopdive-models").start()
    }

    private fun manner() = card {
        put(title(R.string.step_mode))
        fun one(m: Mode, id: Int) = button(id, if (prefs.mode == m) Glass.Look.CHOSEN else Glass.Look.PLAIN, true) { desk?.mode(m) ?: run { prefs.mode = m }; draw() }.apply { isSelected = prefs.mode == m }
        put(row(one(Mode.ASK, R.string.ask_first), one(Mode.AUTO, R.string.auto)), 10f)
        put(soft(if (prefs.mode == Mode.ASK) R.string.ask_first_text else R.string.auto_text), 10f); put(soft(R.string.both_text), 4f)
        put(switch(R.string.pictures, prefs.pictures) { prefs.pictures = it }, 12f)
    }
    @SuppressLint("UseSwitchCompatOrMaterialCode")
    private fun switch(id: Int, on: Boolean, f: (Boolean) -> Unit) = Switch(this).apply { setText(id); textSize = 15f; setTextColor(Glass.INK); isChecked = on; setOnCheckedChangeListener { _, v -> f(v) } }

    private fun extras() = card {
        put(title(R.string.step_extra))
        put(text(getString(R.string.mic_title), 15f, Glass.INK, true), 10f)
        if (!Voice.there(context)) put(soft(R.string.mic_none), 2f) else { put(soft(R.string.mic_text), 2f); put(grant(Voice.allowed(context), Manifest.permission.RECORD_AUDIO), 8f, false) }
        put(text(getString(R.string.notice_title2), 15f, Glass.INK, true), 14f); put(soft(R.string.notice_text2), 2f); put(grant(Notice.allowed(context), "android.permission.POST_NOTIFICATIONS"), 8f, false)
    }
    private fun grant(has: Boolean, permission: String): View = if (has) text(getString(R.string.allowed), 14f, Glass.GOOD) else button(R.string.allow, Glass.Look.PLAIN, true) { requestPermissions(arrayOf(permission), 2) }

    private fun foot() {
        page.put(row(button(R.string.privacy, Glass.Look.QUIET, true) { read(R.string.privacy, R.raw.privacy) }, button(R.string.licences, Glass.Look.QUIET, true) { read(R.string.licences, R.raw.licences) }, button(R.string.take_back, Glass.Look.QUIET, true) { takeBack() }), 12f)
        page.put(text(getString(R.string.version, packageManager.getPackageInfo(packageName, 0).versionName), 12.5f, Glass.SOFT), 6f)
    }
    private fun takeBack() { prefs.agreed = false; HandsService.live?.let { it.desk.close(); it.disableSelf() }; android.widget.Toast.makeText(this, R.string.taken_back, android.widget.Toast.LENGTH_LONG).show(); draw() }
    private fun read(title: Int, body: Int) { AlertDialog.Builder(this).setTitle(title).setMessage(resources.openRawResource(body).bufferedReader().use { it.readText() }).setPositiveButton(R.string.ok, null).show() }
    private fun web(url: String) = try { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url))) } catch (_: android.content.ActivityNotFoundException) {}

    companion object { const val MIC = "microphone" }
}
