package com.swoopdive.app.phone

import android.accessibilityservice.AccessibilityService
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.speech.SpeechRecognizer
import com.swoopdive.app.MainActivity
import com.swoopdive.app.R
import com.swoopdive.app.core.*
import java.util.Date
import java.util.Locale

/** Where everything comes together while the service runs: the box, the pointer, and one job at a time. Used on the main thread. */
class Desk(private val s: HandsService) : BoxTalk {
    private val main = Handler(Looper.getMainLooper())
    val prefs = Prefs(s)
    private val box = Box(s, this); private val pointer = Pointer(s)
    private var control: Control? = null
    /** The talk so far, for "and now send it": what the person said and what came out. It is kept in the memory only and goes with the service. */
    private val talk = ArrayDeque<String>()
    private val voice = Voice(s, { box.heard(it) }, { box.heard(""); said(it) }, { heard(it) })
    val working get() = control != null

    /** For the test build, which writes down what it sees here. Nobody listens in any other. */
    interface Watch { fun shown(s: Shown); fun ended(o: Outcome); fun picture(jpeg: ByteArray); fun did(line: String, ms: Long) {}; fun part(what: String, ms: Long) {} }
    companion object { var watch: Watch? = null }

    fun open() { box.mode(prefs.mode); box.show(); box.listening(false) }
    fun close() { stop(); voice.stop(); box.remove(); pointer.remove(); Notice.remove(s) }

    fun start(order: String, account: AiAccount? = null) {
        if (working || order.isBlank()) return
        open()
        if (account == null && !prefs.ready) { box.note(s.getString(R.string.first_set_up)); return settings() }
        voice.stop(); box.listening(false)
        val c = Control(prefs.mode) { x -> main.post { if (control != null) { box.shows(x); keyboard(x.phase); watch?.shown(x) } } }
        val rules = Rules(s.packageName, s.getString(R.string.app_name)); val a = account ?: prefs.account()
        val ai = AiClient(a) { d -> if (account == null) prefs.door = d }
        val job = Job(order.trim(), PhoneHands(s, pointer, box, rules, c), ai, rules, c, prefs.pictures, talk.toList(), "Now it is ${java.text.SimpleDateFormat("EEEE, d MMMM yyyy, HH:mm", Locale.ENGLISH).format(Date())}. The phone is set to ${Locale.getDefault().getDisplayLanguage(Locale.ENGLISH)}; the person is answered in the language of their job.")
        control = c; s.listen(true); pointer.show(); box.begins(); Notice.show(s); keyboard(Phase.WORKING)
        Thread({
            val o = try { job.run() } catch (e: Exception) { Outcome(false, s.getString(R.string.broke, e.javaClass.simpleName)) }
            main.post { over(order, c, o) }
        }, "swoopdive-job").start()
    }
    private fun over(order: String, c: Control, o: Outcome) {
        control = null; s.listen(false); s.softKeyboardController.setShowMode(AccessibilityService.SHOW_MODE_AUTO); pointer.remove(); Notice.remove(s)
        talk += Job.SAID + order; c.saidSoFar().forEach { talk += Job.SAID + it }; talk += "SwoopDive: ${o.say}"; while (talk.size > 24) talk.removeFirst()
        box.ends(if (o.stopped) s.getString(R.string.stopped) else o.say, o.done); watch?.ended(o)
    }
    /** While the hands work, the phone's keyboard stays away: it would cover half of the page. When it is the person's turn, it is there. */
    private fun keyboard(p: Phase) { s.softKeyboardController.setShowMode(if (p == Phase.WORKING) AccessibilityService.SHOW_MODE_HIDDEN else AccessibilityService.SHOW_MODE_AUTO) }

    override fun stop() { control?.stop() }
    override fun pause(on: Boolean) { control?.pause(on) }
    override fun answer(yes: Boolean) { control?.answer(yes) }
    override fun goOn() { control?.goOn() }
    override fun said(text: String) { val c = control; if (c != null) c.say(text) else start(text) }
    override fun mode(m: Mode) { prefs.mode = m; control?.mode = m; box.mode(m) }
    override fun writing(on: Boolean) { control?.writing(on); if (working) keyboard(if (on) Phase.PAUSED else control!!.shown.phase) }
    override fun closed() { voice.stop(); box.remove(); talk.clear() }
    override fun settings() { s.startActivity(Intent(s, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) }
    override fun mic() {
        if (voice.listening) { voice.stop(); box.listening(false); control?.writing(false); return }
        if (!Voice.there(s)) return box.say(R.string.no_voice)
        if (!Voice.allowed(s)) return s.startActivity(Intent(s, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putExtra(MainActivity.MIC, true))
        control?.writing(true); box.listening(true); voice.start()
    }
    private fun heard(e: Int) {
        box.listening(false); if (e == 0) return; control?.writing(false); box.heard("")
        when (e) { SpeechRecognizer.ERROR_NO_MATCH, SpeechRecognizer.ERROR_SPEECH_TIMEOUT -> {}; SpeechRecognizer.ERROR_LANGUAGE_UNAVAILABLE, SpeechRecognizer.ERROR_LANGUAGE_NOT_SUPPORTED -> box.say(R.string.no_voice_language); else -> box.say(R.string.no_voice) }
    }
    private fun Box.say(id: Int) { if (working) control?.tells(s.getString(id)) else note(s.getString(id)) }
}
