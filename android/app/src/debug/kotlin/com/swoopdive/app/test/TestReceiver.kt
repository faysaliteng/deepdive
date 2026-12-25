package com.swoopdive.app.test

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.util.Log
import com.swoopdive.app.core.AiAccount
import com.swoopdive.app.core.Mode
import com.swoopdive.app.phone.HandsService
import java.io.File

/** Starts jobs with the scripted AI from a computer: adb shell am broadcast -a com.swoopdive.app.test.JOB … (see android/device-test.sh). */
class TestReceiver : BroadcastReceiver() {
    private fun text(i: Intent, name: String) = i.getStringExtra(name)?.let { String(Base64.decode(it, Base64.DEFAULT)) }
    override fun onReceive(c: Context, i: Intent) {
        val app = c.applicationContext; FakeAi.start(app); val desk = HandsService.live?.desk
        text(i, "script")?.let { FakeAi.script(it) }; FakeAi.gap = i.getIntExtra("gap", 250).toLong()
        if (desk == null) { Log.i(FakeAi.TAG, "the service is off"); return }
        desk.onShown = { Log.i(FakeAi.TAG, "box: ${it.phase} | ${it.now} | ${it.next} | ${it.told} | ${it.question?.let { q -> "${q.why} ${q.what} [${q.detail}]" } ?: ""}") }
        desk.onEnd = { Log.i(FakeAi.TAG, "end: done=${it.done} stopped=${it.stopped} | ${it.say}") }
        desk.onPicture = { b -> val f = File(app.filesDir, "picture-${System.currentTimeMillis()}.jpg"); f.writeBytes(b); Log.i(FakeAi.TAG, "picture: ${f.name} ${b.size} bytes") }
        if (i.action?.endsWith(".SCRIPT") == true) return
        i.getStringExtra("mode")?.let { desk.mode(if (it == "auto") Mode.AUTO else Mode.ASK) }
        if (i.action?.endsWith(".JOB") == true) { Log.i(FakeAi.TAG, "job: ${text(i, "order")}"); Handler(Looper.getMainLooper()).post { desk.start(text(i, "order") ?: "a test", AiAccount(FakeAi.url, "script", "not-a-key")) }; return }
        when (i.getStringExtra("what")) { "stop" -> desk.stop(); "pause" -> desk.pause(true); "resume" -> desk.pause(false); "yes" -> desk.answer(true); "no" -> desk.answer(false); "go" -> desk.goOn(); "say" -> desk.said(text(i, "words") ?: ""); "open" -> desk.open(); "close" -> desk.closed() }
    }
}
