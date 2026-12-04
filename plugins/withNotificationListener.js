const {
  withAndroidManifest,
  withMainApplication,
  withDangerousMod,
} = require('@expo/config-plugins');
const fs = require('fs');
const path = require('path');

const PACKAGE_NAME = 'com.sakupas.app';
const SERVICE_CLASS = 'SakuPasNotificationListener';
const MODULE_CLASS = 'SakuPasNotifModule';
const PACKAGE_CLASS = 'SakuPasNotifPackage';

const LISTENER_KOTLIN = `package ${PACKAGE_NAME}

import android.app.Notification
import android.content.Context
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONArray
import org.json.JSONObject

class ${SERVICE_CLASS} : NotificationListenerService() {

    companion object {
        const val PREFS_NAME = "sakupas_notif_prefs"
        const val KEY_QUEUE = "sakupas_notif_queue"

        private val WATCHED_PACKAGES = setOf(
            "com.shopee.id",
            "id.dana",
            "com.gojek.app",
            "ovo.id",
            "com.telkom.mwallet",
            "com.bca",
            "com.bankmandiri.mandirionline",
            "id.co.bri.brimo",
            "id.bni.wondr",
            "id.co.seabank.id",
            "com.bcadigital.blu",
            "com.jago.digitalBanking"
        )

        private var lastHash: Int = 0
        private var lastTimeMs: Long = 0L

        private val PROMO_BLOCKLIST = listOf(
            "promo", "diskon", "voucher", "klaim", "serbu", "gratis ongkir",
            "flash sale", "s/d", "hingga", "cek sekarang", "jangan lewatkan",
            "spesial", "penawaran", "kupon", "shopee live", "shopee video",
            "koin", "undian", "hadiah", "pinjaman", "paylater", "ajak teman",
            "cashback hingga", "cashback s/d", "yuk", "buruan", "beli sekarang",
            "beli di", "nikmati", "dapatkan", "hanya hari ini", "terbatas",
            "eksklusif", "borong", "checkout", "keranjang", "jangan sampai"
        )

        private val TX_KEYWORDS = listOf(
            "berhasil", "sukses", "pembayaran", "dibayar", "transfer",
            "kirim uang", "terima uang", "menerima", "diterima", "uang masuk",
            "dana masuk", "saldo masuk", "top up", "isi saldo", "qris",
            "mutasi", "debit", "kredit"
        )

        private val AMOUNT_REGEX = Regex("""(?i)(rp\\.?\\s*|idr\\s*)\\d+""")
    }

    override fun onNotificationPosted(sbn: StatusBarNotification?) {
        if (sbn == null) return
        val pkg = sbn.packageName ?: return
        if (!WATCHED_PACKAGES.contains(pkg)) return
        if (sbn.isOngoing) return

        val extras = sbn.notification?.extras ?: return
        val title = extras.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim() ?: ""
        val bigText = extras.getCharSequence(Notification.EXTRA_BIG_TEXT)?.toString()?.trim() ?: ""
        val text = extras.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim() ?: ""
        val body = if (bigText.isNotEmpty()) bigText else text
        val fullText = listOf(title, body).filter { it.isNotEmpty() }.joinToString("\\n")

        if (fullText.isBlank()) return

        val lower = fullText.lowercase()
        if (PROMO_BLOCKLIST.any { lower.contains(it) }) return
        if (TX_KEYWORDS.none { lower.contains(it) }) return
        if (!AMOUNT_REGEX.containsMatchIn(lower)) return

        // Deduplicate identical notifications within 5 seconds
        val now = System.currentTimeMillis()
        val currentHash = (pkg + "|" + fullText).hashCode()
        if (currentHash == lastHash && (now - lastTimeMs) < 5000L) return
        lastHash = currentHash
        lastTimeMs = now

        enqueueNotification(pkg, fullText, now)
        ${MODULE_CLASS}.emitIfAlive(pkg, fullText, now)
    }

    private fun enqueueNotification(pkg: String, text: String, timestamp: Long) {
        try {
            val prefs = applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            val existingRaw = prefs.getString(KEY_QUEUE, "[]") ?: "[]"
            val arr = JSONArray(existingRaw)
            val obj = JSONObject().apply {
                put("packageName", pkg)
                put("text", text)
                put("timestamp", timestamp)
            }
            arr.put(obj)
            prefs.edit().putString(KEY_QUEUE, arr.toString()).apply()
        } catch (_: Exception) {
        }
    }
}
`;

const MODULE_KOTLIN = `package ${PACKAGE_NAME}

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import com.facebook.react.modules.core.DeviceEventManagerModule

class ${MODULE_CLASS}(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    companion object {
        @Volatile
        var activeReactContext: ReactApplicationContext? = null

        fun emitIfAlive(pkg: String, text: String, timestamp: Long) {
            try {
                val ctx = activeReactContext ?: return
                if (!ctx.hasActiveReactInstance()) return
                val map = Arguments.createMap().apply {
                    putString("packageName", pkg)
                    putString("text", text)
                    putDouble("timestamp", timestamp.toDouble())
                }
                ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit("onWalletNotification", map)
            } catch (_: Exception) {
            }
        }
    }

    override fun getName(): String = "${MODULE_CLASS}"

    override fun initialize() {
        super.initialize()
        activeReactContext = reactContext
    }

    override fun invalidate() {
        if (activeReactContext === reactContext) {
            activeReactContext = null
        }
        super.invalidate()
    }

    @ReactMethod
    fun isNotificationListenerEnabled(promise: Promise) {
        try {
            val flat = Settings.Secure.getString(
                reactContext.contentResolver,
                "enabled_notification_listeners"
            ) ?: ""
            val expected = ComponentName(reactContext, ${SERVICE_CLASS}::class.java).flattenToString()
            promise.resolve(flat.contains(expected) || flat.contains("${PACKAGE_NAME}/${PACKAGE_NAME}.${SERVICE_CLASS}"))
        } catch (e: Exception) {
            promise.resolve(false)
        }
    }

    @ReactMethod
    fun openNotificationListenerSettings() {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        reactContext.startActivity(intent)
    }

    @ReactMethod
    fun consumePendingNotifications(promise: Promise) {
        try {
            val prefs = reactContext.getSharedPreferences(
                ${SERVICE_CLASS}.PREFS_NAME,
                Context.MODE_PRIVATE
            )
            val raw = prefs.getString(${SERVICE_CLASS}.KEY_QUEUE, "[]") ?: "[]"
            prefs.edit().putString(${SERVICE_CLASS}.KEY_QUEUE, "[]").apply()
            promise.resolve(raw)
        } catch (e: Exception) {
            promise.resolve("[]")
        }
    }
}
`;

const PACKAGE_KOTLIN = `package ${PACKAGE_NAME}

import com.facebook.react.ReactPackage
import com.facebook.react.bridge.NativeModule
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.uimanager.ViewManager

class ${PACKAGE_CLASS} : ReactPackage {
    @Deprecated("Migrate to BaseReactPackage")
    override fun createNativeModules(reactContext: ReactApplicationContext): List<NativeModule> {
        return listOf(${MODULE_CLASS}(reactContext))
    }

    override fun createViewManagers(
        reactContext: ReactApplicationContext
    ): List<ViewManager<in Nothing, in Nothing>> {
        return emptyList()
    }
}
`;

function withNotificationListener(config) {
  config = withAndroidManifest(config, (cfg) => {
    const app = cfg.modResults.manifest.application?.[0];
    if (!app) return cfg;

    app.service = app.service || [];
    const alreadyExists = app.service.some(
      (s) => s.$?.['android:name'] === `.${SERVICE_CLASS}` || s.$?.['android:name'] === `${PACKAGE_NAME}.${SERVICE_CLASS}`
    );

    if (!alreadyExists) {
      app.service.push({
        $: {
          'android:name': `${PACKAGE_NAME}.${SERVICE_CLASS}`,
          'android:label': 'SakuPas E-Wallet Listener',
          'android:permission': 'android.permission.BIND_NOTIFICATION_LISTENER_SERVICE',
          'android:exported': 'true',
        },
        'intent-filter': [
          {
            action: [
              {
                $: {
                  'android:name': 'android.service.notification.NotificationListenerService',
                },
              },
            ],
          },
        ],
      });
    }
    return cfg;
  });

  config = withMainApplication(config, (cfg) => {
    let contents = cfg.modResults.contents;
    if (!contents.includes(`${PACKAGE_CLASS}()`)) {
      contents = contents.replace(
        'PackageList(this).packages.apply {',
        `PackageList(this).packages.apply {\n              add(${PACKAGE_CLASS}())`
      );
    }
    cfg.modResults.contents = contents;
    return cfg;
  });

  config = withDangerousMod(config, [
    'android',
    async (cfg) => {
      const targetDir = path.join(
        cfg.modRequest.platformProjectRoot,
        'app',
        'src',
        'main',
        'java',
        ...PACKAGE_NAME.split('.')
      );
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(path.join(targetDir, `${SERVICE_CLASS}.kt`), LISTENER_KOTLIN);
      fs.writeFileSync(path.join(targetDir, `${MODULE_CLASS}.kt`), MODULE_KOTLIN);
      fs.writeFileSync(path.join(targetDir, `${PACKAGE_CLASS}.kt`), PACKAGE_KOTLIN);
      return cfg;
    },
  ]);

  return config;
}

module.exports = withNotificationListener;
