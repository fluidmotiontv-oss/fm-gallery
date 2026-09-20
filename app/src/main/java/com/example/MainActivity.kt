package com.example

import android.annotation.SuppressLint
import android.os.Bundle
import android.view.View
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.webkit.WebChromeClient
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.viewinterop.AndroidView
import androidx.webkit.WebViewAssetLoader
import com.example.ui.theme.MyApplicationTheme

class MainActivity : ComponentActivity() {
    companion object {
        init {
            try {
                android.system.Os.setenv("LIBGL_ALWAYS_SOFTWARE", "1", true)
                android.system.Os.setenv("GALLIUM_DRIVER", "llvmpipe", true)
                android.system.Os.setenv("MESA_DEBUG", "silent", true)
                android.system.Os.setenv("MESA_LOG_LEVEL", "off", true)
                android.system.Os.setenv("MESA_NO_ERROR", "1", true)
            } catch (e: Throwable) {
                // Environment variables configuration fallback
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        setContent {
            MyApplicationTheme {
                WebViewScreen()
            }
        }
    }
}

class AndroidBridge(private val forceCanvas2d: Boolean) {
    @android.webkit.JavascriptInterface
    fun isCanvas2dForced(): Boolean = forceCanvas2d
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun WebViewScreen() {
    val context = LocalContext.current
    
    // Check if hardware Direct Rendering Infrastructure (DRI) nodes exist or if running on emulator
    val hasDriNode = remember {
        java.io.File("/dev/dri/renderD128").exists() || java.io.File("/dev/dri/card0").exists()
    }
    val isEmulator = remember {
        android.os.Build.HARDWARE.contains("goldfish") || 
        android.os.Build.HARDWARE.contains("ranchu") || 
        android.os.Build.PRODUCT.contains("sdk") ||
        android.os.Build.FINGERPRINT.contains("generic")
    }
    val forceCanvas2d = remember { !hasDriNode || isEmulator }

    // Asset loader for secure and CORS-friendly loading
    val assetLoader = remember {
        WebViewAssetLoader.Builder()
            .addPathHandler("/assets/", WebViewAssetLoader.AssetsPathHandler(context))
            .build()
    }

    val webView = remember {
        WebView(context).apply {
            if (forceCanvas2d) {
                setLayerType(View.LAYER_TYPE_SOFTWARE, null)
            } else {
                setLayerType(View.LAYER_TYPE_NONE, null)
            }
            setBackgroundColor(android.graphics.Color.BLACK)
            addJavascriptInterface(AndroidBridge(forceCanvas2d), "AndroidBridge")
            
            settings.apply {
                javaScriptEnabled = true
                domStorageEnabled = true
                allowFileAccess = true
                allowContentAccess = true
                loadWithOverviewMode = true
                useWideViewPort = true
                databaseEnabled = true
                
                // Optimized performance settings
                cacheMode = WebSettings.LOAD_DEFAULT
                mixedContentMode = WebSettings.MIXED_CONTENT_ALWAYS_ALLOW
                mediaPlaybackRequiresUserGesture = false
                
                // Critical for WebGL stability in some WebViews
                setSupportZoom(false)
            }

            webViewClient = object : WebViewClient() {
                override fun shouldInterceptRequest(
                    view: WebView,
                    request: WebResourceRequest
                ): WebResourceResponse? {
                    val url = request.url
                    // Handle favicon request locally so it never triggers network resolution failure
                    if (url.path?.endsWith("favicon.ico") == true) {
                        return WebResourceResponse(
                            "image/x-icon",
                            "UTF-8",
                            200,
                            "OK",
                            mapOf("Access-Control-Allow-Origin" to "*"),
                            java.io.ByteArrayInputStream(ByteArray(0))
                        )
                    }

                    val intercepted = assetLoader.shouldInterceptRequest(url)
                    if (intercepted != null) {
                        return intercepted
                    }

                    // For any unhandled request on the local appassets domain, return synthetic 404
                    // so Chromium doesn't attempt external DNS resolution for appassets.androidplatform.net
                    if (url.host == "appassets.androidplatform.net") {
                        return WebResourceResponse(
                            "text/plain",
                            "UTF-8",
                            404,
                            "Not Found",
                            mapOf("Access-Control-Allow-Origin" to "*"),
                            java.io.ByteArrayInputStream("Not Found".toByteArray())
                        )
                    }

                    return null
                }

                override fun onReceivedError(
                    view: WebView?,
                    request: WebResourceRequest?,
                    error: android.webkit.WebResourceError?
                ) {
                    val url = request?.url?.toString() ?: ""
                    if (!url.contains("favicon.ico")) {
                        android.util.Log.w("Dragon9Web", "Resource warning: $url -> ${error?.description}")
                    }
                }
            }
            
            webChromeClient = object : WebChromeClient() {
                override fun onConsoleMessage(consoleMessage: android.webkit.ConsoleMessage?): Boolean {
                    android.util.Log.d("Dragon9Web", "${consoleMessage?.message()} [${consoleMessage?.sourceId()}:${consoleMessage?.lineNumber()}]")
                    return true
                }
            }

            // Use asset loader URL with appropriate rendering mode
            val startUrl = if (forceCanvas2d) {
                "https://appassets.androidplatform.net/assets/www/index.html?renderer=canvas2d"
            } else {
                "https://appassets.androidplatform.net/assets/www/index.html"
            }
            loadUrl(startUrl)
        }
    }

    DisposableEffect(webView) {
        onDispose {
            webView.destroy()
        }
    }

    AndroidView(
        modifier = Modifier.fillMaxSize(),
        factory = { webView }
    )
}
