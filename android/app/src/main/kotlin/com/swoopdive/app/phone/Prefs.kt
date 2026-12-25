package com.swoopdive.app.phone

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.swoopdive.app.core.AiAccount
import com.swoopdive.app.core.Door
import com.swoopdive.app.core.Format
import com.swoopdive.app.core.Mode
import java.security.GeneralSecurityException
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Keeps the key of the AI service. It is encrypted with a key of the Android Keystore that never leaves this phone; only the encrypted text is in the app's
 * folder, and the app's folder is in no backup (see the manifest).
 */
class KeyVault(c: Context) {
    private val prefs = c.getSharedPreferences("vault", Context.MODE_PRIVATE)
    private fun secret(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
            init(KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT).setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build())
        }.generateKey()
    }
    fun put(value: String) {
        if (value.isEmpty()) return prefs.edit().remove(ITEM).apply()
        val c = Cipher.getInstance(WAY).apply { init(Cipher.ENCRYPT_MODE, secret()) }
        prefs.edit().putString(ITEM, Base64.encodeToString(c.iv + c.doFinal(value.toByteArray()), Base64.NO_WRAP)).apply()
    }
    fun get(): String {
        val b = Base64.decode(prefs.getString(ITEM, null) ?: return "", Base64.NO_WRAP)
        return try { String(Cipher.getInstance(WAY).apply { init(Cipher.DECRYPT_MODE, secret(), GCMParameterSpec(128, b, 0, 12)) }.doFinal(b, 12, b.size - 12)) } catch (_: GeneralSecurityException) { "" }
    }
    val has get() = prefs.contains(ITEM)
    private companion object { const val ALIAS = "swoopdive.ai"; const val ITEM = "key"; const val WAY = "AES/GCM/NoPadding" }
}

/** What the person has set. The key is not here, see [KeyVault]. */
class Prefs(c: Context) {
    private val p = c.getSharedPreferences("settings", Context.MODE_PRIVATE)
    val vault = KeyVault(c)
    /** The person has read what SwoopDive needs and why, and said yes. */
    var agreed get() = p.getBoolean("agreed", false); set(v) = p.edit().putBoolean("agreed", v).apply()
    var askedNotice get() = p.getBoolean("notice", false); set(v) = p.edit().putBoolean("notice", v).apply()
    var service get() = p.getString("service", "") ?: ""; set(v) = p.edit().putString("service", v).apply()
    var url get() = p.getString("url", "") ?: ""; set(v) { if (v != url) p.edit().putString("url", v).remove("door").apply() }
    var model get() = p.getString("model", "") ?: ""; set(v) = p.edit().putString("model", v).apply()
    var mode get() = if (p.getBoolean("auto", false)) Mode.AUTO else Mode.ASK; set(v) = p.edit().putBoolean("auto", v == Mode.AUTO).apply()
    var pictures get() = p.getBoolean("pictures", true); set(v) = p.edit().putBoolean("pictures", v).apply()
    /** Where the address answered last time: its format and its path. */
    var door: Door?
        get() = p.getString("door", null)?.split(' ', limit = 2)?.let { try { Door(Format.valueOf(it[0]), it[1]) } catch (_: Exception) { null } }
        set(v) = p.edit().apply { if (v == null) remove("door") else putString("door", "${v.format} ${v.base}") }.apply()
    val ready get() = agreed && url.isNotEmpty() && model.isNotEmpty()
    fun account() = AiAccount(url, model, vault.get(), door)
}
