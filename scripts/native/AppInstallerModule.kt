package com.dynamicscheduler.app

import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Environment
import android.provider.Settings
import androidx.core.content.FileProvider
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.io.BufferedInputStream
import java.io.File
import java.io.FileOutputStream
import java.net.HttpURLConnection
import java.net.URL

class AppInstallerModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    override fun getName(): String = "AppInstaller"

    @ReactMethod
    fun canInstallUnknownApps(promise: Promise) {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val canInstall = reactContext.packageManager.canRequestPackageInstalls()
                promise.resolve(canInstall)
            } else {
                promise.resolve(true)
            }
        } catch (e: Exception) {
            promise.reject("PERMISSION_CHECK_ERROR", e.message, e)
        }
    }

    @ReactMethod
    fun openInstallPermissionSettings() {
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                val intent = Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES).apply {
                    data = Uri.parse("package:${reactContext.packageName}")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                reactContext.startActivity(intent)
            }
        } catch (e: Exception) {
            // Fallback: general security settings
            try {
                val intent = Intent(Settings.ACTION_SECURITY_SETTINGS).apply {
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                }
                reactContext.startActivity(intent)
            } catch (ignored: Exception) {}
        }
    }

    @ReactMethod
    fun downloadAndInstall(downloadUrl: String, version: String, promise: Promise) {
        Thread {
            var connection: HttpURLConnection? = null
            try {
                var currentUrl = downloadUrl
                var redirects = 0

                // Follow up to 5 HTTP 301/302/307 redirects (required for Supabase Storage CDN)
                while (redirects < 5) {
                    val url = URL(currentUrl)
                    connection = url.openConnection() as HttpURLConnection
                    connection.instanceFollowRedirects = false
                    connection.connectTimeout = 30000
                    connection.readTimeout = 60000
                    connection.setRequestProperty("User-Agent", "DynamicScheduler-AppUpdater")
                    connection.connect()

                    val status = connection.responseCode
                    if (status == HttpURLConnection.HTTP_MOVED_PERM ||
                        status == HttpURLConnection.HTTP_MOVED_TEMP ||
                        status == HttpURLConnection.HTTP_SEE_OTHER ||
                        status == 307
                    ) {
                        val newUrl = connection.getHeaderField("Location")
                        if (newUrl.isNullOrEmpty()) break
                        currentUrl = newUrl
                        redirects++
                        connection.disconnect()
                    } else {
                        break
                    }
                }

                if (connection == null || connection.responseCode != HttpURLConnection.HTTP_OK) {
                    val code = connection?.responseCode ?: -1
                    promise.reject("HTTP_ERROR", "Server returned HTTP status code $code")
                    return@Thread
                }

                val totalBytes = connection.contentLengthLong
                val downloadDir = reactContext.getExternalFilesDir(Environment.DIRECTORY_DOWNLOADS)
                if (downloadDir != null && !downloadDir.exists()) {
                    downloadDir.mkdirs()
                }

                val cleanVersion = version.replace("[^a-zA-Z0-9._-]".toRegex(), "_")
                val apkFile = File(downloadDir, "DynamicScheduler-$cleanVersion.apk")
                if (apkFile.exists()) {
                    apkFile.delete()
                }

                val input = BufferedInputStream(connection.inputStream)
                val output = FileOutputStream(apkFile)
                val buffer = ByteArray(8192)
                var bytesRead: Long = 0
                var n: Int
                var lastPercent = -1

                while (input.read(buffer).also { n = it } != -1) {
                    output.write(buffer, 0, n)
                    bytesRead += n

                    val percent = if (totalBytes > 0) ((bytesRead * 100) / totalBytes).toInt() else 0
                    if (percent != lastPercent) {
                        lastPercent = percent
                        val params = Arguments.createMap().apply {
                            putInt("percent", percent)
                            putDouble("bytesRead", bytesRead.toDouble())
                            putDouble("totalBytes", totalBytes.toDouble())
                        }
                        reactContext
                            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                            .emit("AppInstallerProgress", params)
                    }
                }

                output.flush()
                output.close()
                input.close()

                // Launch Android Package Installer via FileProvider
                val apkUri = FileProvider.getUriForFile(
                    reactContext,
                    "${reactContext.packageName}.fileprovider",
                    apkFile
                )

                val installIntent = Intent(Intent.ACTION_VIEW).apply {
                    setDataAndType(apkUri, "application/vnd.android.package-archive")
                    addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
                }

                reactContext.startActivity(installIntent)
                promise.resolve(true)
            } catch (e: Exception) {
                promise.reject("INSTALL_ERROR", e.message, e)
            } finally {
                connection?.disconnect()
            }
        }.start()
    }
}
