package com.islamiclibrary.app

import android.Manifest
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
import androidx.core.content.ContextCompat
import androidx.documentfile.provider.DocumentFile
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.PermissionState
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.ActivityCallback
import com.getcapacitor.annotation.CapacitorPlugin
import com.getcapacitor.annotation.Permission
import com.getcapacitor.annotation.PermissionCallback
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileInputStream
import java.security.MessageDigest

@CapacitorPlugin(
    name = "IslamicLibraryNative",
    permissions = [
        Permission(
            alias = "storage",
            strings = [Manifest.permission.READ_EXTERNAL_STORAGE]
        )
    ]
)
class IslamicLibraryPlugin : Plugin() {

    private val ioScope = CoroutineScope(Dispatchers.IO)

    override fun handleOnNewIntent(intent: Intent) {
        super.handleOnNewIntent(intent)
        extractSharedPdfUris(intent)
    }

    private fun isAllFilesAccessGranted(): Boolean {
        return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            Environment.isExternalStorageManager()
        } else {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.READ_EXTERNAL_STORAGE
            ) == PackageManager.PERMISSION_GRANTED
        }
    }

    @PluginMethod
    fun hasAllFilesPermission(call: PluginCall) {
        val res = JSObject()
        res.put("granted", isAllFilesAccessGranted())
        res.put("sdkInt", Build.VERSION.SDK_INT)
        call.resolve(res)
    }

    @PluginMethod
    fun requestAllFilesPermission(call: PluginCall) {
        if (isAllFilesAccessGranted()) {
            val res = JSObject()
            res.put("granted", true)
            call.resolve(res)
            return
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            try {
                val intent = Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION).apply {
                    data = Uri.parse("package:${context.packageName}")
                }
                startActivityForResult(call, intent, "handleAllFilesSettingsReturn")
            } catch (_: Exception) {
                val fallback = Intent(Settings.ACTION_MANAGE_ALL_FILES_ACCESS_PERMISSION)
                startActivityForResult(call, fallback, "handleAllFilesSettingsReturn")
            }
        } else {
            requestPermissionForAlias("storage", call, "handleLegacyStoragePermission")
        }
    }

    @ActivityCallback
    private fun handleAllFilesSettingsReturn(call: PluginCall?, _result: ActivityResult) {
        if (call == null) return
        val res = JSObject()
        res.put("granted", isAllFilesAccessGranted())
        call.resolve(res)
    }

    @PermissionCallback
    private fun handleLegacyStoragePermission(call: PluginCall) {
        val granted = getPermissionState("storage") == PermissionState.GRANTED || isAllFilesAccessGranted()
        val res = JSObject()
        res.put("granted", granted)
        call.resolve(res)
    }

    /**
     * Scans all readable shared external storage recursively (including Download, Documents, Books,
     * and any shared Maktab folder) when full storage permission is granted.
     * Note: Android OS enforces strict Scoped Storage isolation on Android/data/<other_app> even
     * with MANAGE_EXTERNAL_STORAGE; those paths are safely skipped without crashing.
     */
    @PluginMethod
    fun scanFullExternalStorage(call: PluginCall) {
        if (!isAllFilesAccessGranted()) {
            call.reject("لم يتم منح إذن الوصول الكامل لذاكرة التخزين بعد")
            return
        }

        ioScope.launch {
            try {
                val filesArray = JSArray()
                val seenCanonicalPaths = HashSet<String>()
                var maktabFolderDetected = false
                var maktabPdfCount = 0

                val rootDir = Environment.getExternalStorageDirectory()
                if (rootDir != null && rootDir.exists() && rootDir.canRead()) {
                    val stack = ArrayDeque<File>()
                    stack.add(rootDir)

                    while (stack.isNotEmpty()) {
                        val current = stack.removeFirst()
                        val name = current.name
                        // Skip hidden caches and OS-restricted Android/data & Android/obb sandboxes
                        if (name.startsWith(".") && current != rootDir) continue
                        val abs = current.absolutePath
                        if (abs.endsWith("/Android/obb", ignoreCase = true) ||
                            abs.contains("/Android/obb/", ignoreCase = true)
                        ) {
                            continue
                        }
                        // Avoid scanning unrelated third-party caches under Android/data,
                        // while still inspecting Maktab's folder if the OS version allows reading it.
                        if (abs.equals("${rootDir.absolutePath}/Android/data", ignoreCase = true)) {
                            val dataChildren = try {
                                current.listFiles()
                            } catch (_: SecurityException) {
                                null
                            }
                            if (dataChildren != null) {
                                for (dataChild in dataChildren) {
                                    if (dataChild.isDirectory &&
                                        dataChild.canRead() &&
                                        (dataChild.name.contains("maktab", ignoreCase = true) ||
                                            dataChild.name.contains("مكتب"))
                                    ) {
                                        maktabFolderDetected = true
                                        stack.add(dataChild)
                                    }
                                }
                            }
                            continue
                        }

                        if (abs.contains("maktab", ignoreCase = true) || abs.contains("مكتب")) {
                            maktabFolderDetected = true
                        }

                        val children = try {
                            current.listFiles()
                        } catch (_: SecurityException) {
                            null
                        } ?: continue
                        for (child in children) {
                            if (child.isDirectory) {
                                if (child.canRead()) {
                                    stack.add(child)
                                }
                            } else if (child.isFile && child.name.endsWith(".pdf", ignoreCase = true)) {
                                val canonical = try {
                                    child.canonicalPath
                                } catch (_: Exception) {
                                    child.absolutePath
                                }
                                if (!seenCanonicalPaths.add(canonical)) continue

                                val relPath = child.absolutePath.removePrefix(rootDir.absolutePath).trimStart('/')
                                if (relPath.contains("maktab", ignoreCase = true) || relPath.contains("مكتب")) {
                                    maktabFolderDetected = true
                                    maktabPdfCount++
                                }

                                val obj = JSObject()
                                obj.put("path", child.absolutePath)
                                obj.put("uri", Uri.fromFile(child).toString())
                                obj.put("name", child.name)
                                obj.put("relativePath", relPath)
                                obj.put("size", child.length())
                                obj.put("lastModified", child.lastModified())
                                filesArray.put(obj)
                            }
                        }
                    }
                }

                val res = JSObject()
                res.put("files", filesArray)
                res.put("maktabFolderDetected", maktabFolderDetected)
                res.put("maktabPdfCount", maktabPdfCount)
                call.resolve(res)
            } catch (e: Exception) {
                call.reject("فشل فحص ذاكرة التخزين: ${e.localizedMessage}")
            }
        }
    }

    @PluginMethod
    fun getPendingSharedPdfs(call: PluginCall) {
        val intent = activity?.intent
        val action = intent?.action
        val isShareOrView = action == Intent.ACTION_SEND ||
            action == Intent.ACTION_SEND_MULTIPLE ||
            action == Intent.ACTION_VIEW
        val uris = if (intent != null && isShareOrView) collectIntentUris(intent) else emptyList()
        val array = JSArray()
        uris.forEach { uri ->
            array.put(queryUriMetadata(uri))
        }
        if (intent != null && isShareOrView) {
            intent.action = Intent.ACTION_MAIN
            intent.data = null
            intent.clipData = null
            intent.removeExtra(Intent.EXTRA_STREAM)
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
            call.reject("URI أو المسار مطلوب")
            return
        }
        ioScope.launch {
            try {
                val bytes = if (uriString.startsWith("/")) {
                    FileInputStream(File(uriString)).use { it.readBytes() }
                } else {
                    val uri = Uri.parse(uriString)
                    if (uri.scheme == "file" && uri.path != null) {
                        FileInputStream(File(uri.path!!)).use { it.readBytes() }
                    } else {
                        context.contentResolver.openInputStream(uri)?.use { input ->
                            val out = ByteArrayOutputStream()
                            val buf = ByteArray(16384)
                            var read: Int
                            while (input.read(buf).also { read = it } != -1) {
                                out.write(buf, 0, read)
                            }
                            out.toByteArray()
                        } ?: throw IllegalStateException("تعذر فتح مجرى القراءة")
                    }
                }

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

        val res = JSObject()
        res.put("sdkInt", Build.VERSION.SDK_INT)
        res.put("hasManageExternalStorage", isAllFilesAccessGranted())
        res.put("maktabDocumentProviderFound", maktabProviderFound)
        res.put("documentProviders", providerList)
        call.resolve(res)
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
