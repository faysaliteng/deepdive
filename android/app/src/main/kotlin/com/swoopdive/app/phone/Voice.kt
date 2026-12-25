package com.swoopdive.app.phone

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import java.util.Locale

/** What is said becomes text on the phone itself, by Android's own on-device recognition. Where the phone has none, there is no voice: the sound goes nowhere else. */
class Voice(private val c: Context, private val piece: (String) -> Unit, private val whole: (String) -> Unit, private val ends: (Int) -> Unit) {
    private var r: SpeechRecognizer? = null
    val listening get() = r != null
    fun start() {
        stop()
        if (Build.VERSION.SDK_INT < 31 || !SpeechRecognizer.isOnDeviceRecognitionAvailable(c)) return ends(NO_RECOGNITION)
        val x = SpeechRecognizer.createOnDeviceSpeechRecognizer(c); r = x
        x.setRecognitionListener(object : RecognitionListener {
            private fun best(b: Bundle?) = b?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
            override fun onPartialResults(b: Bundle?) { best(b).let { if (it.isNotEmpty()) piece(it) } }
            override fun onResults(b: Bundle?) { val t = best(b); stop(); ends(0); if (t.isNotBlank()) whole(t) }
            override fun onError(e: Int) { stop(); ends(e) }
            override fun onReadyForSpeech(b: Bundle?) {} override fun onBeginningOfSpeech() {} override fun onRmsChanged(v: Float) {} override fun onBufferReceived(b: ByteArray?) {} override fun onEndOfSpeech() {} override fun onEvent(t: Int, b: Bundle?) {}
        })
        x.startListening(Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM).putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true).putExtra(RecognizerIntent.EXTRA_LANGUAGE, Locale.getDefault().toLanguageTag()).putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, true))
    }
    fun stop() { r?.destroy(); r = null }

    companion object {
        const val NO_RECOGNITION = -1
        fun allowed(c: Context) = c.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        fun there(c: Context) = Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(c)
    }
}
