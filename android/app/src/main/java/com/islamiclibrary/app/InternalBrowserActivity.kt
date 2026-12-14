package com.islamiclibrary.app

import android.annotation.SuppressLint
import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.net.Uri
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import androidx.appcompat.app.AppCompatActivity
import java.util.Locale

class InternalBrowserActivity : AppCompatActivity() {

    companion object {
        const val EXTRA_URL = "extra_url"
        const val RESULT_ACTION = "result_action"
        const val RESULT_PDF_URL = "result_pdf_url"
        const val RESULT_TITLE = "result_title"
        const val RESULT_FINAL_URL = "result_final_url"
    }

    private lateinit var webView: WebView
    private lateinit var urlTitleView: TextView
    private lateinit var progressBar: ProgressBar
    private lateinit var downloadDetectedBtn: Button
    private var lastDetectedPdfUrl: String? = null

    private fun isSafePublicHttpUrl(raw: String): Boolean {
        return try {
            val uri = Uri.parse(raw)
            val scheme = uri.scheme?.lowercase(Locale.ROOT) ?: return false
            if (scheme != "https" && scheme != "http") return false
            val host = uri.host?.lowercase(Locale.ROOT) ?: return false
            if (
                host == "localhost" ||
                host == "0.0.0.0" ||
                host == "::1" ||
                host.endsWith(".local") ||
                host.startsWith("127.") ||
                host.startsWith("10.") ||
                host.startsWith("192.168.") ||
                host.startsWith("169.254.")
            ) {
                return false
            }
            true
        } catch (_: Exception) {
            false
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val initialUrl = intent.getStringExtra(EXTRA_URL) ?: "https://archive.org/details/islamic_books"

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutDirection = View.LAYOUT_DIRECTION_RTL
            setBackgroundColor(Color.parseColor("#FBF9F4"))
            layoutParams = ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
            )
        }

        val topBar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setPadding(24, 24, 24, 24)
            setBackgroundColor(Color.parseColor("#0E4D3A"))
        }

        val closeBtn = Button(this).apply {
            text = "إغلاق"
            setTextColor(Color.WHITE)
            setBackgroundColor(Color.parseColor("#135D47"))
            setOnClickListener {
                setResult(
                    Activity.RESULT_OK,
                    Intent().apply {
                        putExtra(RESULT_ACTION, "closed")
                        putExtra(RESULT_FINAL_URL, webView.url ?: initialUrl)
                        putExtra(RESULT_TITLE, webView.title ?: "")
                    }
                )
                finish()
            }
        }

        urlTitleView = TextView(this).apply {
            text = initialUrl
            setTextColor(Color.WHITE)
            textSize = 14f
            maxLines = 1
            setPadding(20, 0, 20, 0)
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }

        downloadDetectedBtn = Button(this).apply {
            text = "تنزيل PDF"
            visibility = View.GONE
            setTextColor(Color.parseColor("#0E4D3A"))
            setBackgroundColor(Color.parseColor("#D8B25C"))
            setOnClickListener {
                val pdf = lastDetectedPdfUrl
                if (!pdf.isNullOrBlank()) {
                    returnPdfForDownload(pdf, webView.title ?: "كتاب إسلامي")
                }
            }
        }

        topBar.addView(closeBtn)
        topBar.addView(urlTitleView)
        topBar.addView(downloadDetectedBtn)

        progressBar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply {
            max = 100
            visibility = View.GONE
            layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 8)
        }

        webView = WebView(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f
            )
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.builtInZoomControls = true
            settings.displayZoomControls = false

            webChromeClient = object : WebChromeClient() {
                override fun onProgressChanged(view: WebView?, newProgress: Int) {
                    progressBar.visibility = if (newProgress < 100) View.VISIBLE else View.GONE
                    progressBar.progress = newProgress
                }

                override fun onReceivedTitle(view: WebView?, title: String?) {
                    if (!title.isNullOrBlank()) {
                        urlTitleView.text = title
                    }
                }
            }

            webViewClient = object : WebViewClient() {
                override fun shouldOverrideUrlLoading(
                    view: WebView?,
                    request: WebResourceRequest?
                ): Boolean {
                    val target = request?.url?.toString() ?: return false
                    if (!isSafePublicHttpUrl(target)) {
                        return true
                    }
                    if (target.lowercase(Locale.ROOT).endsWith(".pdf")) {
                        returnPdfForDownload(target, view?.title ?: "كتاب PDF")
                        return true
                    }
                    return false
                }

                override fun onPageFinished(view: WebView?, url: String?) {
                    super.onPageFinished(view, url)
                    if (!url.isNullOrBlank()) {
                        urlTitleView.text = view?.title?.takeIf { it.isNotBlank() } ?: url
                        if (url.lowercase(Locale.ROOT).endsWith(".pdf")) {
                            lastDetectedPdfUrl = url
                            downloadDetectedBtn.visibility = View.VISIBLE
                        }
                    }
                }
            }

            setDownloadListener { url, _, _, mimeType, _ ->
                if (isSafePublicHttpUrl(url) &&
                    (url.lowercase(Locale.ROOT).endsWith(".pdf") ||
                        mimeType.equals("application/pdf", ignoreCase = true))
                ) {
                    returnPdfForDownload(url, title ?: "كتاب إسلامي")
                }
            }
        }

        root.addView(topBar)
        root.addView(progressBar)
        root.addView(webView)
        setContentView(root)

        if (isSafePublicHttpUrl(initialUrl)) {
            webView.loadUrl(initialUrl)
        } else {
            finish()
        }
    }

    private fun returnPdfForDownload(pdfUrl: String, title: String) {
        setResult(
            Activity.RESULT_OK,
            Intent().apply {
                putExtra(RESULT_ACTION, "download_pdf")
                putExtra(RESULT_PDF_URL, pdfUrl)
                putExtra(RESULT_TITLE, title)
                putExtra(RESULT_FINAL_URL, webView.url ?: pdfUrl)
            }
        )
        finish()
    }
}
