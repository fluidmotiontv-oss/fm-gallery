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
        // Pre-create and ensure clean directory structures for Chromium cache and code cache
        try {
            val appCacheDir = cacheDir
            listOf(
                File(appCacheDir, "WebView/Default/HTTP Cache/Code Cache/js"),
                File(appCacheDir, "WebView/Default/HTTP Cache/Code Cache/wasm"),
                File(appCacheDir, "WebView/Default/HTTP Cache/index-dir"),
                File(appCacheDir, "WebView/Default/Code Cache/js"),
                File(appCacheDir, "WebView/Default/Code Cache/wasm"),
                File(appCacheDir, "WebView/Default/index-dir"),
                File(appCacheDir, "WebView/HTTP Cache/Code Cache/js"),
                File(appCacheDir, "WebView/HTTP Cache/Code Cache/wasm"),
                File(appCacheDir, "WebView/HTTP Cache/index-dir")
            ).forEach { dir ->
                if (!dir.exists()) {
                    dir.mkdirs()
                }
            }
        } catch (e: Throwable) {
            Log.w("MainApplication", "Directory prep warning", e)
        }

        // Configure Chromium flags for software rasterization container environments
        val flags = "_ --disable-gpu --disable-gpu-compositing --disable-vulkan --use-gl=disabled --disable-gpu-rasterization --disable-accelerated-2d-canvas --disable-gpu-shader-disk-cache --disk-cache-dir=/dev/null --media-cache-size=0\n"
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
            android.system.Os.setenv("MESA_LOADER_DRIVER_OVERRIDE", "swrast", true)
            android.system.Os.setenv("MESA_NO_ERROR", "1", true)
            android.system.Os.setenv("MESA_LOG_FILE", "/dev/null", true)
            android.system.Os.setenv("GALLIUM_LOG_FILE", "/dev/null", true)
            android.system.Os.setenv("MESA_VK_DEVICE_SELECT_FORCE_DEFAULT_DEVICE", "1", true)
            android.system.Os.setenv("LIBGL_DRI3_DISABLE", "1", true)
            android.system.Os.setenv("LIBGL_DRI2_DISABLE", "1", true)
            android.system.Os.setenv("DRI_PRIME", "0", true)
            android.system.Os.setenv("LIBGL_DRIVERS_PATH", "/dev/null", true)
            android.system.Os.setenv("MESA_DRI_NODES", "0", true)
            android.system.Os.setenv("VK_ICD_FILENAMES", "", true)
            android.system.Os.setenv("VK_DRIVER_FILES", "", true)
            android.system.Os.setenv("DRM_SHIM_DEBUG", "0", true)
            android.system.Os.setenv("LIBGL_KOPPER_DRI2", "true", true)
            android.system.Os.setenv("MESA_GL_VERSION_OVERRIDE", "3.0", true)
            android.system.Os.setenv("MESA_GLES_VERSION_OVERRIDE", "3.0", true)
        } catch (_: Throwable) {}
    }
}
