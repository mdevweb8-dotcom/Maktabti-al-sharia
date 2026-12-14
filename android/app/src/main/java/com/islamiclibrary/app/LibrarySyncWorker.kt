package com.islamiclibrary.app

import android.content.Context
import android.os.Environment
import androidx.work.CoroutineWorker
import androidx.work.WorkerParameters
import java.io.File

class LibrarySyncWorker(
    appContext: Context,
    params: WorkerParameters
) : CoroutineWorker(appContext, params) {

    override suspend fun doWork(): Result {
        val taskId = inputData.getString("taskId") ?: "background_sync"
        val taskKind = inputData.getString("taskKind") ?: "rescan-storage"
        val sqlite = LibrarySQLiteHelper(applicationContext)

        return try {
            var pdfCount = 0
            val root = Environment.getExternalStorageDirectory()
            if (root != null && root.exists() && root.canRead()) {
                val dirsToCheck = listOf(
                    File(root, "Download"),
                    File(root, "Documents"),
                    File(root, "Books")
                )
                for (dir in dirsToCheck) {
                    if (dir.exists() && dir.canRead()) {
                        dir.walkTopDown()
                            .maxDepth(4)
                            .filter { it.isFile && it.name.endsWith(".pdf", ignoreCase = true) }
                            .forEach { _ -> pdfCount++ }
                    }
                }
            }

            val summary = "فحص الخلفية ($taskKind): تم رصد $pdfCount ملف PDF في مجلدات التنزيل والكتب."
            sqlite.appendTaskLog(taskId, "success", summary)
            sqlite.appendOperationLog("WorkManager", "info", summary)
            Result.success()
        } catch (e: Exception) {
            sqlite.appendTaskLog(taskId, "failed", e.localizedMessage ?: "فشل الفحص الخلفي")
            Result.retry()
        }
    }
}
