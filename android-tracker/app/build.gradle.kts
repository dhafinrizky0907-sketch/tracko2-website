plugins { id("com.android.application"); id("org.jetbrains.kotlin.android") }
android { namespace = "id.tracko2.tracker"; compileSdk = 35
    defaultConfig { applicationId = "id.tracko2.tracker"; minSdk = 26; targetSdk = 35; versionCode = 7; versionName = "0.5.1" }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}
