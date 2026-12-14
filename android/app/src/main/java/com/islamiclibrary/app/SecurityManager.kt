package com.islamiclibrary.app

import android.content.Context
import android.content.pm.ApplicationInfo
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.nio.charset.StandardCharsets
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

class SecurityManager(private val context: Context) {

    companion object {
        private const val KEYSTORE_PROVIDER = "AndroidKeyStore"
        private const val DEFAULT_ALIAS = "islamic_library_vault_aes_key"
        private const val TRANSFORMATION = "AES/GCM/NoPadding"
    }

    private fun getOrCreateKey(alias: String): SecretKey {
        val ks = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
        val existing = ks.getKey(alias, null) as? SecretKey
        if (existing != null) return existing

        val generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE_PROVIDER)
        val spec = KeyGenParameterSpec.Builder(
            alias,
            KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT
        )
            .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
            .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
            .setKeySize(256)
            .build()
        generator.init(spec)
        return generator.generateKey()
    }

    fun getStatus(): Map<String, Any> {
        var keystoreAvailable = false
        var aliasExists = false
        try {
            val ks = KeyStore.getInstance(KEYSTORE_PROVIDER).apply { load(null) }
            keystoreAvailable = true
            aliasExists = ks.containsAlias(DEFAULT_ALIAS)
            if (!aliasExists) {
                getOrCreateKey(DEFAULT_ALIAS)
                aliasExists = ks.containsAlias(DEFAULT_ALIAS)
            }
        } catch (_: Exception) {
            keystoreAvailable = false
        }

        val isDebuggable = (context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE) != 0
        return mapOf(
            "keystoreAvailable" to keystoreAvailable,
            "aliasExists" to aliasExists,
            "algorithm" to TRANSFORMATION,
            "isDebuggable" to isDebuggable,
            "networkCleartextAllowed" to false
        )
    }

    fun encrypt(aliasKey: String, plaintext: String): Pair<String, String> {
        val sanitizedAlias = if (aliasKey.isBlank()) DEFAULT_ALIAS else "islamic_lib_${aliasKey.take(32)}"
        val key = getOrCreateKey(sanitizedAlias)
        val cipher = Cipher.getInstance(TRANSFORMATION)
        cipher.init(Cipher.ENCRYPT_MODE, key)
        val ciphertext = cipher.doFinal(plaintext.toByteArray(StandardCharsets.UTF_8))
        val iv = cipher.iv
        return Pair(
            Base64.encodeToString(ciphertext, Base64.NO_WRAP),
            Base64.encodeToString(iv, Base64.NO_WRAP)
        )
    }

    fun decrypt(aliasKey: String, ciphertextBase64: String, ivBase64: String): String {
        val sanitizedAlias = if (aliasKey.isBlank()) DEFAULT_ALIAS else "islamic_lib_${aliasKey.take(32)}"
        val key = getOrCreateKey(sanitizedAlias)
        val cipher = Cipher.getInstance(TRANSFORMATION)
        val iv = Base64.decode(ivBase64, Base64.NO_WRAP)
        val ciphertext = Base64.decode(ciphertextBase64, Base64.NO_WRAP)
        cipher.init(Cipher.DECRYPT_MODE, key, GCMParameterSpec(128, iv))
        val plainBytes = cipher.doFinal(ciphertext)
        return String(plainBytes, StandardCharsets.UTF_8)
    }
}
