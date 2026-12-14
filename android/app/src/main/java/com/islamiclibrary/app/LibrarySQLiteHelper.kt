package com.islamiclibrary.app

import android.content.ContentValues
import android.content.Context
import android.database.sqlite.SQLiteDatabase
import android.database.sqlite.SQLiteOpenHelper

class LibrarySQLiteHelper(context: Context) :
    SQLiteOpenHelper(context, DB_NAME, null, DB_VERSION) {

    companion object {
        const val DB_NAME = "islamic_smart_library.db"
        const val DB_VERSION = 1
    }

    override fun onCreate(db: SQLiteDatabase) {
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS books_meta (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                author TEXT NOT NULL,
                category_id TEXT NOT NULL,
                page_count INTEGER NOT NULL DEFAULT 0,
                file_size INTEGER NOT NULL DEFAULT 0,
                file_name TEXT NOT NULL,
                relative_path TEXT NOT NULL,
                sha256 TEXT,
                updated_at INTEGER NOT NULL
            )
            """.trimIndent()
        )
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS download_jobs (
                id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                url TEXT NOT NULL,
                download_manager_id INTEGER,
                status TEXT NOT NULL,
                local_uri TEXT,
                created_at INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            )
            """.trimIndent()
        )
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS scheduled_tasks (
                id TEXT PRIMARY KEY,
                kind TEXT NOT NULL,
                interval_hours INTEGER NOT NULL,
                enabled INTEGER NOT NULL DEFAULT 1,
                last_run_at INTEGER,
                last_status TEXT
            )
            """.trimIndent()
        )
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS task_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                task_id TEXT NOT NULL,
                status TEXT NOT NULL,
                summary TEXT NOT NULL,
                created_at INTEGER NOT NULL
            )
            """.trimIndent()
        )
        db.execSQL(
            """
            CREATE TABLE IF NOT EXISTS operation_logs (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                module TEXT NOT NULL,
                level TEXT NOT NULL,
                message TEXT NOT NULL,
                created_at INTEGER NOT NULL
            )
            """.trimIndent()
        )
    }

    override fun onUpgrade(db: SQLiteDatabase, oldVersion: Int, newVersion: Int) {
        onCreate(db)
    }

    fun upsertBook(
        id: String,
        title: String,
        author: String,
        categoryId: String,
        pageCount: Int,
        fileSize: Long,
        fileName: String,
        relativePath: String,
        sha256: String
    ) {
        val db = writableDatabase
        val values = ContentValues().apply {
            put("id", id)
            put("title", title)
            put("author", author)
            put("category_id", categoryId)
            put("page_count", pageCount)
            put("file_size", fileSize)
            put("file_name", fileName)
            put("relative_path", relativePath)
            put("sha256", sha256)
            put("updated_at", System.currentTimeMillis())
        }
        db.insertWithOnConflict("books_meta", null, values, SQLiteDatabase.CONFLICT_REPLACE)
    }

    fun recordDownloadJob(
        id: String,
        title: String,
        url: String,
        downloadManagerId: Long,
        status: String
    ) {
        val now = System.currentTimeMillis()
        val values = ContentValues().apply {
            put("id", id)
            put("title", title)
            put("url", url)
            put("download_manager_id", downloadManagerId)
            put("status", status)
            put("created_at", now)
            put("updated_at", now)
        }
        writableDatabase.insertWithOnConflict("download_jobs", null, values, SQLiteDatabase.CONFLICT_REPLACE)
    }

    fun upsertScheduledTask(id: String, kind: String, intervalHours: Int, enabled: Boolean) {
        val values = ContentValues().apply {
            put("id", id)
            put("kind", kind)
            put("interval_hours", intervalHours)
            put("enabled", if (enabled) 1 else 0)
        }
        writableDatabase.insertWithOnConflict("scheduled_tasks", null, values, SQLiteDatabase.CONFLICT_REPLACE)
    }

    fun appendTaskLog(taskId: String, status: String, summary: String) {
        val values = ContentValues().apply {
            put("task_id", taskId)
            put("status", status)
            put("summary", summary)
            put("created_at", System.currentTimeMillis())
        }
        writableDatabase.insert("task_logs", null, values)
    }

    fun appendOperationLog(module: String, level: String, message: String) {
        val values = ContentValues().apply {
            put("module", module)
            put("level", level)
            put("message", message)
            put("created_at", System.currentTimeMillis())
        }
        writableDatabase.insert("operation_logs", null, values)
    }

    data class Stats(
        val booksCount: Int,
        val downloadsCount: Int,
        val tasksCount: Int,
        val logsCount: Int,
        val dbPath: String
    )

    fun readStats(context: Context): Stats {
        val db = readableDatabase
        fun countTable(table: String): Int {
            db.rawQuery("SELECT COUNT(*) FROM $table", null).use { cursor ->
                return if (cursor.moveToFirst()) cursor.getInt(0) else 0
            }
        }
        return Stats(
            booksCount = countTable("books_meta"),
            downloadsCount = countTable("download_jobs"),
            tasksCount = countTable("scheduled_tasks"),
            logsCount = countTable("operation_logs"),
            dbPath = context.getDatabasePath(DB_NAME).absolutePath
        )
    }
}
