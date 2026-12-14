package com.islamiclibrary.app

import android.app.Activity
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.DocumentsContract
import android.provider.OpenableColumns
import android.provider.Settings
import android.util.Base64
import androidx.activity.result.ActivityResult
import androidx.documentfile.provider.DocumentFile
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.io.ByteArrayOutputStream
import java.security.MessageDigest

@CapacitorPlugin(name = "IslamicLibraryNative")
class IslamicLibraryPlugin : Plugin() {

    private val ioScope = CoroutineScope(Dispatchers.IO)

    override fun handleOnNewIntent(intent: Intent) {
        super.handleOnNewIntent(intent)
        extractSharedPdfUris(intent)
    }

    @PluginMethod
    fun getPendingSharedPdfs(call: PluginCall) {
        val intent = activity?.intent
        val uris = if (intent != null) collectIntentUris(intent) else emptyList()
        val array = JSArray()
        uris.forEach { uri ->
            array.put(queryUriMetadata(uri))
        }
        val res = JSObject()
        res.put("items", array)
        call.resolve(res)
    }

    @PluginMethod
    fun pickBooksFolder(call: PluginCall) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT_TREE).apply {
            addFlags(
                Intent.FLAG_GRANT_READ_URI_PERMISSION or
                    Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION or
                    Intent.FLAG_GRANT_PREFIX_URI_PERMISSION
            )
        }
        startActivityForResult(call, intent, "handleFolderPicked")
    }

    @ActivityCallback
    private fun handleFolderPicked(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        if (result.resultCode != Activity.RESULT_OK || result.data?.data == null) {
            call.reject("تم إلغاء اختيار المجلد")
            return
        }
        val treeUri = result.data!!.data!!
        val flags = result.data!!.flags and Intent.FLAG_GRANT_READ_URI_PERMISSION
        context.contentResolver.takePersistableUriPermission(
            treeUri,
            if (flags != 0) flags else Intent.FLAG_GRANT_READ_URI_PERMISSION
        )
        val doc = DocumentFile.fromTreeUri(context, treeUri)
        val res = JSObject()
        res.put("uri", treeUri.toString())
        res.put("name", doc?.name ?: "مجلد الكتب")
        call.resolve(res)
    }

    @PluginMethod
    fun pickSinglePdf(call: PluginCall) {
        val intent = Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
            addCategory(Intent.CATEGORY_OPENABLE)
            type = "application/pdf"
            putExtra(Intent.EXTRA_ALLOW_MULTIPLE, true)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
        }
        startActivityForResult(call, intent, "handleDocumentPicked")
    }

    @ActivityCallback
    private fun handleDocumentPicked(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        if (result.resultCode != Activity.RESULT_OK || result.data == null) {
            call.reject("لم يتم اختيار ملف")
            return
        }
        val uris = collectIntentUris(result.data!!)
        val array = JSArray()
        uris.forEach { uri ->
            try {
                context.contentResolver.takePersistableUriPermission(
                    uri,
                    Intent.FLAG_GRANT_READ_URI_PERMISSION
                )
            } catch (_: SecurityException) {
            }
            array.put(queryUriMetadata(uri))
        }
        val res = JSObject()
        res.put("items", array)
        call.resolve(res)
    }

    @PluginMethod
    fun scanPersistedFolder(call: PluginCall) {
        val uriString = call.getString("uri")
        if (uriString.isNullOrBlank()) {
            call.reject("معرف المجلد مطلوب")
            return
        }
        ioScope.launch {
            try {
                val treeUri = Uri.parse(uriString)
                val root = DocumentFile.fromTreeUri(context, treeUri)
                if (root == null || !root.canRead()) {
                    call.reject("صلاحية الوصول إلى المجلد غير مفعلة")
                    return@launch
                }
                val discovered = JSArray()
                traverseDocumentTree(root, "", discovered)
                val res = JSObject()
                res.put("files", discovered)
                call.resolve(res)
            } catch (e: Exception) {
                call.reject("فشل فحص المجلد: ${e.localizedMessage}")
            }
        }
    }

    @PluginMethod
    fun readPdfBase64(call: PluginCall) {
        val uriString = call.getString("uri")
        if (uriString.isNullOrBlank()) {
            call.reject("URI مطلوب")
            return
        }
        ioScope.launch {
            try {
                val uri = Uri.parse(uriString)
                val bytes = context.contentResolver.openInputStream(uri)?.use { input ->
                    val out = ByteArrayOutputStream()
                    val buf = ByteArray(16384)
                    var read: Int
                    while (input.read(buf).also { read = it } != -1) {
                        out.write(buf, 0, read)
                    }
                    out.toByteArray()
                } ?: throw IllegalStateException("تعذر فتح مجرى القراءة")

                val sha256 = MessageDigest.getInstance("SHA-256")
                    .digest(bytes)
                    .joinToString("") { "%02x".format(it) }

                val res = JSObject()
                res.put("base64", Base64.encodeToString(bytes, Base64.NO_WRAP))
                res.put("sha256", sha256)
                res.put("size", bytes.size)
                call.resolve(res)
            } catch (e: Exception) {
                call.reject("تعذر قراءة الملف: ${e.localizedMessage}")
            }
        }
    }

    @PluginMethod
    fun inspectMaktabAndProviders(call: PluginCall) {
        val pm = context.packageManager
        val providersIntent = Intent(DocumentsContract.PROVIDER_INTERFACE)
        val providers = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            pm.queryIntentContentProviders(providersIntent, PackageManager.ResolveInfoFlags.of(0L))
        } else {
            @Suppress("DEPRECATION")
            pm.queryIntentContentProviders(providersIntent, 0)
        }

        val providerList = JSArray()
        var maktabProviderFound = false
        providers.forEach { info ->
            val pkg = info.providerInfo.packageName
            val authority = info.providerInfo.authority
            val obj = JSObject()
            obj.put("packageName", pkg)
            obj.put("authority", authority)
            providerList.put(obj)
            if (pkg.contains("maktab", ignoreCase = true)) {
                maktabProviderFound = true
            }
        }

        val hasAllFilesAccess = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Environment.isExternalStorageManager()
        } else {
            true
        }

        val res = JSObject()
        res.put("sdkInt", Build.VERSION.SDK_INT)
        res.put("hasManageExternalStorage", hasAllFilesAccess)
        res.put("maktabDocumentProviderFound", maktabProviderFound)
        res.put("documentProviders", providerList)
        call.resolve(res)
    }

    @PluginMethod
    fun openManageAllFilesSettings(call: PluginCall) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            val intent = Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION).apply {
                data = Uri.parse("package:${context.packageName}")
            }
            activity?.startActivity(intent)
        }
        call.resolve()
    }

    private fun traverseDocumentTree(dir: DocumentFile, prefix: String, out: JSArray) {
        for (child in dir.listFiles()) {
            val name = child.name ?: continue
            val relPath = if (prefix.isEmpty()) name else "$prefix/$name"
            if (child.isDirectory) {
                traverseDocumentTree(child, relPath, out)
            } else if (child.isFile && (name.endsWith(".pdf", ignoreCase = true) || child.type == "application/pdf")) {
                val item = JSObject()
                item.put("uri", child.uri.toString())
                item.put("name", name)
                item.put("relativePath", relPath)
                item.put("size", child.length())
                item.put("lastModified", child.lastModified())
                out.put(item)
            }
        }
    }

    private fun collectIntentUris(intent: Intent): List<Uri> {
        val uris = mutableListOf<Uri>()
        intent.data?.let { uris.add(it) }
        intent.clipData?.let { clip ->
            for (i in 0 until clip.itemCount) {
                clip.getItemAt(i).uri?.let { uris.add(it) }
            }
        }
        val singleStream: Uri? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent.getParcelableExtra(Intent.EXTRA_STREAM)
        }
        singleStream?.let { uris.add(it) }

        val multiStreams: ArrayList<Uri>? = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java)
        } else {
            @Suppress("DEPRECATION")
            intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM)
        }
        multiStreams?.let { uris.addAll(it) }
        return uris.distinct()
    }

    private fun extractSharedPdfUris(intent: Intent) {
        val uris = collectIntentUris(intent)
        if (uris.isEmpty()) return
        val array = JSArray()
        uris.forEach { array.put(queryUriMetadata(it)) }
        val event = JSObject()
        event.put("items", array)
        notifyListeners("sharedPdfsReceived", event)
    }

    private fun queryUriMetadata(uri: Uri): JSObject {
        var name = "shared_book.pdf"
        var size = 0L
        context.contentResolver.query(uri, null, null, null, null)?.use { cursor ->
            if (cursor.moveToFirst()) {
                val nameIdx = cursor.getColumnIndex(OpenableColumns.DISPLAY_NAME)
                val sizeIdx = cursor.getColumnIndex(OpenableColumns.SIZE)
                if (nameIdx >= 0) name = cursor.getString(nameIdx) ?: name
                if (sizeIdx >= 0) size = cursor.getLong(sizeIdx)
            }
        }
        val obj = JSObject()
        obj.put("uri", uri.toString())
        obj.put("name", name)
        obj.put("size", size)
        return obj
    }
}
