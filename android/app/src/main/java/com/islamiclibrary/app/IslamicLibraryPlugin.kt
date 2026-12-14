package com.islamiclibrary.app

import android.Manifest
import android.app.Activity
import android.app.DownloadManager
import android.content.Context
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
import androidx.work.Data
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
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
import java.util.concurrent.TimeUnit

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
    private val sqliteHelper by lazy { LibrarySQLiteHelper(context.applicationContext) }
    private val securityManager by lazy { SecurityManager(context.applicationContext) }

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

    @PluginMethod
    fun getSecurityStatus(call: PluginCall) {
        val status = securityManager.getStatus()
        val res = JSObject()
        res.put("keystoreAvailable", status["keystoreAvailable"] as? Boolean ?: false)
        res.put("aliasExists", status["aliasExists"] as? Boolean ?: false)
        res.put("algorithm", status["algorithm"] as? String ?: "AES/GCM/NoPadding")
        res.put("isDebuggable", status["isDebuggable"] as? Boolean ?: false)
        res.put("networkCleartextAllowed", status["networkCleartextAllowed"] as? Boolean ?: false)
        call.resolve(res)
    }

    @PluginMethod
    fun encryptVaultEntry(call: PluginCall) {
        val aliasKey = call.getString("aliasKey") ?: "default"
        val plaintext = call.getString("plaintext")
        if (plaintext == null) {
            call.reject("النص المطلوب تشفيره مفقود")
            return
        }
        try {
            val (cipher, iv) = securityManager.encrypt(aliasKey, plaintext)
            val res = JSObject()
            res.put("ciphertextBase64", cipher)
            res.put("ivBase64", iv)
            call.resolve(res)
        } catch (e: Exception) {
            call.reject("فشل التشفير عبر Android Keystore: ${e.localizedMessage}")
        }
    }

    @PluginMethod
    fun decryptVaultEntry(call: PluginCall) {
        val aliasKey = call.getString("aliasKey") ?: "default"
        val cipher = call.getString("ciphertextBase64")
        val iv = call.getString("ivBase64")
        if (cipher.isNullOrBlank() || iv.isNullOrBlank()) {
            call.reject("بيانات التشفير ناقصة")
            return
        }
        try {
            val plaintext = securityManager.decrypt(aliasKey, cipher, iv)
            val res = JSObject()
            res.put("plaintext", plaintext)
            call.resolve(res)
        } catch (e: Exception) {
            call.reject("فشل فك التشفير: ${e.localizedMessage}")
        }
    }

    @PluginMethod
    fun openInternalBrowser(call: PluginCall) {
        val url = call.getString("url")
        if (url.isNullOrBlank()) {
            call.reject("الرابط مطلوب لفتح المتصفح الداخلي")
            return
        }
        val intent = Intent(context, InternalBrowserActivity::class.java).apply {
            putExtra(InternalBrowserActivity.EXTRA_URL, url)
        }
        startActivityForResult(call, intent, "handleInternalBrowserReturn")
    }

    @ActivityCallback
    private fun handleInternalBrowserReturn(call: PluginCall?, result: ActivityResult) {
        if (call == null) return
        val data = result.data
        val res = JSObject()
        res.put("action", data?.getStringExtra(InternalBrowserActivity.RESULT_ACTION) ?: "closed")
        data?.getStringExtra(InternalBrowserActivity.RESULT_PDF_URL)?.let { res.put("pdfUrl", it) }
        data?.getStringExtra(InternalBrowserActivity.RESULT_TITLE)?.let { res.put("title", it) }
        data?.getStringExtra(InternalBrowserActivity.RESULT_FINAL_URL)?.let { res.put("finalUrl", it) }
        call.resolve(res)
    }

    @PluginMethod
    fun startNativeDownload(call: PluginCall) {
        val url = call.getString("url")
        val fileName = call.getString("fileName") ?: "islamic_book_${System.currentTimeMillis()}.pdf"
        val title = call.getString("title") ?: fileName
        if (url.isNullOrBlank() || (!url.startsWith("https://") && !url.startsWith("http://"))) {
            call.reject("رابط التنزيل غير صالح")
            return
        }
        try {
            val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
            val request = DownloadManager.Request(Uri.parse(url))
                .setTitle(title)
                .setDescription("تنزيل كتاب للمكتبة الإسلامية")
                .setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                .setDestinationInExternalFilesDir(
                    context,
                    Environment.DIRECTORY_DOWNLOADS,
                    fileName
                )
            val downloadId = dm.enqueue(request)
            val destFile = File(
                context.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS),
                fileName
            )
            sqliteHelper.recordDownloadJob("dl-$downloadId", title, url, downloadId, "running")
            sqliteHelper.appendOperationLog("DownloadManager", "info", "بدء تنزيل أصلي: $title")

            val res = JSObject()
            res.put("downloadId", downloadId)
            res.put("destinationPath", destFile.absolutePath)
            call.resolve(res)
        } catch (e: Exception) {
            call.reject("فشل بدء DownloadManager: ${e.localizedMessage}")
        }
    }

    @PluginMethod
    fun getNativeDownloadStatus(call: PluginCall) {
        val downloadId = call.getLong("downloadId")
        if (downloadId == null) {
            call.reject("downloadId مطلوب")
            return
        }
        val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
        val query = DownloadManager.Query().setFilterById(downloadId)
        dm.query(query)?.use { cursor ->
            if (!cursor.moveToFirst()) {
                val res = JSObject()
                res.put("status", "failed")
                res.put("bytesDownloaded", 0)
                res.put("totalBytes", 0)
                res.put("reason", "لم يتم العثور على مهمة التنزيل")
                call.resolve(res)
                return
            }
            val statusCode = cursor.getInt(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS))
            val downloaded = cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR))
            val total = cursor.getLong(cursor.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES))
            val localUriIdx = cursor.getColumnIndex(DownloadManager.COLUMN_LOCAL_URI)
            val localUri = if (localUriIdx >= 0) cursor.getString(localUriIdx) else null
            val reasonIdx = cursor.getColumnIndex(DownloadManager.COLUMN_REASON)
            val reasonCode = if (reasonIdx >= 0) cursor.getInt(reasonIdx) else 0

            val statusName = when (statusCode) {
                DownloadManager.STATUS_PENDING -> "pending"
                DownloadManager.STATUS_RUNNING -> "running"
                DownloadManager.STATUS_PAUSED -> "paused"
                DownloadManager.STATUS_SUCCESSFUL -> "successful"
                else -> "failed"
            }

            val res = JSObject()
            res.put("status", statusName)
            res.put("bytesDownloaded", downloaded)
            res.put("totalBytes", total)
            if (localUri != null) res.put("localUri", localUri)
            if (statusName == "failed") res.put("reason", "رمز فشل التنزيل: $reasonCode")
            call.resolve(res)
            return
        }
        call.reject("تعذر الاستعلام عن DownloadManager")
    }

    @PluginMethod
    fun scheduleBackgroundWork(call: PluginCall) {
        val taskId = call.getString("taskId") ?: "default_sync"
        val taskKind = call.getString("taskKind") ?: "rescan-storage"
        val intervalHours = (call.getInt("intervalHours") ?: 12).coerceAtLeast(1).toLong()
        val uniqueWorkName = "islamic_lib_task_$taskId"

        val input = Data.Builder()
            .putString("taskId", taskId)
            .putString("taskKind", taskKind)
            .build()

        val request = PeriodicWorkRequestBuilder<LibrarySyncWorker>(intervalHours, TimeUnit.HOURS)
            .setInputData(input)
            .build()

        WorkManager.getInstance(context.applicationContext).enqueueUniquePeriodicWork(
            uniqueWorkName,
            ExistingPeriodicWorkPolicy.UPDATE,
            request
        )
        sqliteHelper.upsertScheduledTask(taskId, taskKind, intervalHours.toInt(), true)

        val res = JSObject()
        res.put("scheduled", true)
        res.put("uniqueWorkName", uniqueWorkName)
        call.resolve(res)
    }

    @PluginMethod
    fun cancelBackgroundWork(call: PluginCall) {
        val taskId = call.getString("taskId") ?: "default_sync"
        val uniqueWorkName = "islamic_lib_task_$taskId"
        WorkManager.getInstance(context.applicationContext).cancelUniqueWork(uniqueWorkName)
        val res = JSObject()
        res.put("cancelled", true)
        call.resolve(res)
    }

    @PluginMethod
    fun syncBookToSqlite(call: PluginCall) {
        val id = call.getString("id") ?: return call.reject("id مطلوب")
        val title = call.getString("title") ?: "كتاب"
        val author = call.getString("author") ?: "غير محدد"
        val categoryId = call.getString("categoryId") ?: "general-islamic"
        val pageCount = call.getInt("pageCount") ?: 0
        val fileSize = call.getLong("fileSize") ?: 0L
        val fileName = call.getString("fileName") ?: "$id.pdf"
        val relativePath = call.getString("relativePath") ?: fileName
        val sha256 = call.getString("sha256") ?: ""

        ioScope.launch {
            sqliteHelper.upsertBook(
                id = id,
                title = title,
                author = author,
                categoryId = categoryId,
                pageCount = pageCount,
                fileSize = fileSize,
                fileName = fileName,
                relativePath = relativePath,
                sha256 = sha256
            )
            val res = JSObject()
            res.put("synced", true)
            call.resolve(res)
        }
    }

    @PluginMethod
    fun getSqliteStats(call: PluginCall) {
        ioScope.launch {
            val stats = sqliteHelper.readStats(context.applicationContext)
            val res = JSObject()
            res.put("booksCount", stats.booksCount)
            res.put("downloadsCount", stats.downloadsCount)
            res.put("tasksCount", stats.tasksCount)
            res.put("logsCount", stats.logsCount)
            res.put("dbPath", stats.dbPath)
            call.resolve(res)
        }
    }

    @PluginMethod
    fun postLocalNotification(call: PluginCall) {
        val title = call.getString("title") ?: "المكتبة الإسلامية"
        val body = call.getString("body") ?: ""
        val channelId = call.getString("channelId") ?: LibraryNotificationHelper.DEFAULT_CHANNEL_ID
        val posted = LibraryNotificationHelper.postNotification(context.applicationContext, title, body, channelId)
        val res = JSObject()
        res.put("posted", posted)
        call.resolve(res)
    }
}

