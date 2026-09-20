package com.example

import android.app.Application
import android.util.Log
import java.io.File

class MainApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        initializeEnvironment()
    }

    private fun initializeEnvironment() {
        // Clean stale/corrupted cache on startup so Chromium initializes its simple index cleanly
        try {
            val httpCache = File(cacheDir, "WebView/Default/HTTP Cache")
            if (httpCache.exists()) {
                httpCache.deleteRecursively()
            }
        } catch (e: Throwable) {
            Log.w("MainApplication", "Cache cleanup warning", e)
        }

        // Configure Chromium flags for headless / software container environments
        val flags = "_ --disable-gpu --disable-gpu-compositing --disable-vulkan --use-gl=disabled --disable-gpu-rasterization --disable-accelerated-2d-canvas\n"
        listOf(
            "/data/local/tmp/webview-command-line",
            "/data/local/tmp/android-webview-command-line",
            "/data/local/tmp/content-shell-command-line"
        ).forEach { path ->
            try {
                val file = File(path)
                file.writeText(flags)
            } catch (_: Throwable) {
                // Ignore if filesystem permission restricts access
            }
        }

        try {
            android.system.Os.setenv("MESA_DEBUG", "silent", true)
            android.system.Os.setenv("LIBGL_DEBUG", "silent", true)
            android.system.Os.setenv("EGL_LOG_LEVEL", "fatal", true)
            android.system.Os.setenv("LIBGL_ALWAYS_SOFTWARE", "1", true)
            android.system.Os.setenv("GALLIUM_DRIVER", "swrast", true)
            android.system.Os.setenv("MESA_NO_ERROR", "1", true)
            android.system.Os.setenv("MESA_LOG_FILE", "/dev/null", true)
            android.system.Os.setenv("GALLIUM_LOG_FILE", "/dev/null", true)
        } catch (_: Throwable) {}
    }
}
