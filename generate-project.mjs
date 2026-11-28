import fs from 'node:fs/promises';
import path from 'node:path';

const SEARCH_URLS = {
  duckduckgo: { name: 'DuckDuckGo', url: 'https://duckduckgo.com/?q=' },
  google: { name: 'Google', url: 'https://www.google.com/search?q=' },
  brave: { name: 'Brave Search', url: 'https://search.brave.com/search?q=' },
  startpage: { name: 'Startpage', url: 'https://www.startpage.com/do/search?q=' },
  kagi: { name: 'Kagi', url: 'https://kagi.com/search?q=' },
};

const MODULE_FLAGS = [
  ['ad-tracker-shield', 'MODULE_AD_SHIELD'],
  ['tab-freezer', 'MODULE_TAB_FREEZER'],
  ['image-lazy-defer', 'MODULE_IMAGE_LAZY_DEFER'],
  ['telemetry-zero', 'MODULE_TELEMETRY_ZERO'],
  ['bottom-omnibox', 'MODULE_BOTTOM_OMNIBOX'],
  ['swipe-gestures', 'MODULE_SWIPE_GESTURES'],
  ['speed-dial', 'MODULE_SPEED_DIAL'],
  ['tab-strip', 'MODULE_TAB_STRIP'],
  ['floating-fab', 'MODULE_FLOATING_FAB'],
  ['amoled-theme-engine', 'MODULE_AMOLED_THEME'],
  ['custom-accent', 'MODULE_CUSTOM_ACCENT'],
  ['force-dark-web', 'MODULE_FORCE_DARK_WEB'],
  ['custom-css-injector', 'MODULE_CUSTOM_CSS'],
  ['reader-mode', 'MODULE_READER_MODE'],
  ['find-in-page', 'MODULE_FIND_IN_PAGE'],
  ['desktop-ua', 'MODULE_DESKTOP_UA'],
  ['download-queue', 'MODULE_DOWNLOAD_QUEUE'],
  ['session-burn', 'MODULE_SESSION_BURN'],
];

const PACKAGE_ID_RE = /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/;
const APP_NAME_RE = /^[A-Za-z0-9][A-Za-z0-9 _.-]{0,31}$/;
const HEX_RE = /^#[0-9A-Fa-f]{6}$/;

function escKotlin(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$').replace(/\r?\n/g, '\\n');
}

function escXml(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, "\\'");
}

async function writeConfined(baseDir, relPath, content) {
  const root = path.resolve(baseDir);
  const target = path.resolve(root, relPath.replace(/^\/+/, ''));
  if (!target.startsWith(root + path.sep)) {
    throw new Error(`Refusing to write outside build dir: ${relPath}`);
  }
  await fs.mkdir(path.dirname(target), { recursive: true });
  await fs.writeFile(target, content, 'utf8');
}

async function main() {
  const b64 = process.env.CONFIG_B64 || '';
  if (!b64) throw new Error('CONFIG_B64 environment variable is required.');
  const raw = JSON.parse(Buffer.from(b64, 'base64').toString('utf8'));

  const appName = typeof raw.appName === 'string' && APP_NAME_RE.test(raw.appName.trim()) ? raw.appName.trim() : 'Modula';
  const pkg = typeof raw.packageId === 'string' && PACKAGE_ID_RE.test(raw.packageId.trim()) ? raw.packageId.trim() : 'com.modula.browser';
  const pkgPath = pkg.replace(/\./g, '/');
  const search = SEARCH_URLS[raw.searchEngine] || SEARCH_URLS.duckduckgo;
  const themeMode = ['light', 'graphite', 'amoled'].includes(raw.themeMode) ? raw.themeMode : 'light';
  const accentColor = typeof raw.accentColor === 'string' && HEX_RE.test(raw.accentColor) ? raw.accentColor : '#2563EB';
  const fontScale = Math.min(125, Math.max(85, Number(raw.fontScale) || 100));
  const customCss = typeof raw.customCss === 'string' ? raw.customCss.slice(0, 4096) : '';
  const mods = raw.enabledModules && typeof raw.enabledModules === 'object' ? raw.enabledModules : {};

  const buildConfigFlags = MODULE_FLAGS.map(
    ([id, flag]) => `        buildConfigField("boolean", "${flag}", "${Boolean(mods[id])}")`
  ).join('\n');

  const outDir = path.resolve('android-build');
  await fs.rm(outDir, { recursive: true, force: true });

  const slug = appName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'modula';
  await writeConfined(outDir, '.apk-slug', slug);

  await writeConfined(outDir, 'settings.gradle.kts', `pluginManagement {
    repositories { google(); mavenCentral(); gradlePluginPortal() }
}
dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories { google(); mavenCentral() }
}
rootProject.name = "${escKotlin(appName)}"
include(":app")
`);

  await writeConfined(outDir, 'build.gradle.kts', `plugins {
    id("com.android.application") version "8.7.3" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`);

  await writeConfined(outDir, 'gradle.properties', `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
android.nonTransitiveRClass=true
`);

  await writeConfined(outDir, 'app/build.gradle.kts', `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${pkg}"
    compileSdk = 35

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"

${buildConfigFlags}
        buildConfigField("String", "APP_DISPLAY_NAME", "\\"${escKotlin(appName)}\\"")
        buildConfigField("String", "DEFAULT_SEARCH_URL", "\\"${search.url}\\"")
        buildConfigField("String", "THEME_MODE", "\\"${themeMode}\\"")
        buildConfigField("String", "ACCENT_HEX", "\\"${accentColor}\\"")
        buildConfigField("int", "FONT_SCALE_PCT", "${fontScale}")
    }

    signingConfigs {
        create("release") {
            val ksPath = System.getenv("MODULA_KEYSTORE_PATH")
            if (!ksPath.isNullOrBlank()) {
                storeFile = file(ksPath)
                storePassword = System.getenv("MODULA_KEYSTORE_PASSWORD") ?: "modula123"
                keyAlias = System.getenv("MODULA_KEY_ALIAS") ?: "modula"
                keyPassword = System.getenv("MODULA_KEY_PASSWORD") ?: "modula123"
            }
        }
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            if (!System.getenv("MODULA_KEYSTORE_PATH").isNullOrBlank()) {
                signingConfig = signingConfigs.getByName("release")
            }
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }

    buildFeatures { buildConfig = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
    implementation("androidx.webkit:webkit:1.12.1")
    implementation("com.google.android.material:material:1.12.0")
}
`);

  await writeConfined(outDir, 'app/proguard-rules.pro', `-optimizationpasses 5
-assumenosideeffects class android.util.Log { public static *** d(...); public static *** v(...); }
`);

  await writeConfined(outDir, 'app/src/main/AndroidManifest.xml', `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">
    <uses-permission android:name="android.permission.INTERNET" />
    <application
        android:allowBackup="false"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.Modula"
        android:hardwareAccelerated="true">
        <meta-data android:name="android.webkit.WebView.MetricsOptOut" android:value="true" />
        <meta-data android:name="android.webkit.WebView.EnableSafeBrowsing" android:value="true" />
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:configChanges="orientation|screenSize|keyboardHidden">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="https" />
                <data android:scheme="http" />
            </intent-filter>
        </activity>
    </application>
</manifest>
`);

  await writeConfined(outDir, 'app/src/main/res/values/strings.xml', `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${escXml(appName)}</string>
</resources>
`);

  await writeConfined(outDir, 'app/src/main/res/values/themes.xml', `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.Modula" parent="Theme.Material3.DayNight.NoActionBar" />
</resources>
`);

  await writeConfined(outDir, `app/src/main/java/${pkgPath}/MainActivity.kt`, `package ${pkg}

import android.annotation.SuppressLint
import android.graphics.Color
import android.os.Bundle
import android.view.Gravity
import android.view.inputmethod.EditorInfo
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.webkit.WebSettingsCompat
import androidx.webkit.WebViewFeature
import java.io.ByteArrayInputStream
import java.net.URLEncoder

class MainActivity : AppCompatActivity() {
    private lateinit var webView: WebView
    private lateinit var urlInput: EditText
    private var desktopMode = BuildConfig.MODULE_DESKTOP_UA

    private val blockedHosts = setOf(
        "doubleclick.net", "googlesyndication.com", "google-analytics.com",
        "googletagmanager.com", "facebook.net", "adnxs.com", "taboola.com",
        "outbrain.com", "scorecardresearch.com", "hotjar.com", "mixpanel.com"
    )

    private val customCss = "${escKotlin(customCss)}"

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val isDark = BuildConfig.THEME_MODE != "light"
        val bgHex = when (BuildConfig.THEME_MODE) {
            "amoled" -> "#000000"
            "graphite" -> "#111827"
            else -> "#FFFFFF"
        }
        val barBgHex = when (BuildConfig.THEME_MODE) {
            "amoled" -> "#09090B"
            "graphite" -> "#1F2937"
            else -> "#F8FAFC"
        }
        val fgColor = if (isDark) Color.WHITE else Color.parseColor("#0F172A")
        val accent = try { Color.parseColor(BuildConfig.ACCENT_HEX) } catch (_: Exception) { Color.parseColor("#2563EB") }

        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor(bgHex))
        }

        webView = WebView(this).apply {
            layoutParams = LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, 0, 1f)
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            settings.textZoom = BuildConfig.FONT_SCALE_PCT
            settings.allowFileAccess = false
            settings.allowContentAccess = false
            settings.mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
            settings.safeBrowsingEnabled = true
            settings.cacheMode = WebSettings.LOAD_DEFAULT
            if (desktopMode) {
                settings.userAgentString = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
            }
        }

        // Privacy-first cookie policy: block third-party tracking cookies
        CookieManager.getInstance().apply {
            setAcceptCookie(true)
            setAcceptThirdPartyCookies(webView, false)
        }

        if (BuildConfig.MODULE_FORCE_DARK_WEB && WebViewFeature.isFeatureSupported(WebViewFeature.ALGORITHMIC_DARKENING)) {
            WebSettingsCompat.setAlgorithmicDarkeningAllowed(webView.settings, true)
        }

        webView.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                if (BuildConfig.MODULE_AD_SHIELD) {
                    val host = request?.url?.host?.lowercase() ?: return null
                    if (blockedHosts.any { host == it || host.endsWith(".$it") }) {
                        return WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
                    }
                }
                return super.shouldInterceptRequest(view, request)
            }

            override fun onPageFinished(view: WebView?, url: String?) {
                super.onPageFinished(view, url)
                if (!url.isNullOrBlank()) urlInput.setText(url)
                if (BuildConfig.MODULE_CUSTOM_CSS && customCss.isNotBlank()) {
                    val safe = customCss.replace("\\", "\\\\").replace("'", "\\'").replace("\n", " ")
                    view?.evaluateJavascript(
                        "(function(){var s=document.createElement('style');s.textContent='$safe';document.head.appendChild(s);})();",
                        null
                    )
                }
            }
        }

        val bar = LinearLayout(this).apply {
            orientation = LinearLayout.HORIZONTAL
            gravity = Gravity.CENTER_VERTICAL
            setBackgroundColor(Color.parseColor(barBgHex))
            setPadding(16, 12, 16, 12)
        }

        urlInput = EditText(this).apply {
            layoutParams = LinearLayout.LayoutParams(0, LinearLayout.LayoutParams.WRAP_CONTENT, 1f)
            hint = "Search or enter URL"
            setTextColor(fgColor)
            setHintTextColor(if (isDark) Color.parseColor("#94A3B8") else Color.parseColor("#64748B"))
            setSingleLine(true)
            imeOptions = EditorInfo.IME_ACTION_GO
            setOnEditorActionListener { _, actionId, _ ->
                if (actionId == EditorInfo.IME_ACTION_GO || actionId == EditorInfo.IME_ACTION_DONE) {
                    navigateTo(text.toString())
                    true
                } else false
            }
        }

        val goBtn = Button(this).apply {
            text = "Go"
            setTextColor(Color.WHITE)
            setBackgroundColor(accent)
            setOnClickListener { navigateTo(urlInput.text.toString()) }
        }

        bar.addView(urlInput)
        bar.addView(goBtn)

        if (BuildConfig.MODULE_SESSION_BURN) {
            val burnBtn = Button(this).apply {
                text = "Burn"
                setOnClickListener {
                    webView.clearHistory()
                    webView.clearCache(true)
                    CookieManager.getInstance().removeAllCookies(null)
                    Toast.makeText(this@MainActivity, "Session cleared", Toast.LENGTH_SHORT).show()
                }
            }
            bar.addView(burnBtn)
        }

        if (BuildConfig.MODULE_BOTTOM_OMNIBOX) {
            root.addView(webView)
            root.addView(bar)
        } else {
            root.addView(bar)
            root.addView(webView)
        }

        setContentView(root)

        val startUrl = intent?.dataString ?: BuildConfig.DEFAULT_SEARCH_URL.substringBefore("?")
        navigateTo(startUrl)
    }

    private fun navigateTo(raw: String) {
        val trimmed = raw.trim()
        if (trimmed.isEmpty()) return
        val target = when {
            trimmed.startsWith("https://") || trimmed.startsWith("http://") -> trimmed
            trimmed.contains(".") && !trimmed.contains(" ") -> "https://$trimmed"
            else -> BuildConfig.DEFAULT_SEARCH_URL + URLEncoder.encode(trimmed, "UTF-8")
        }
        webView.loadUrl(target)
    }

    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }
}
`);

  console.log(`Generated Android project for ${appName} (${pkg}) -> android-build`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
