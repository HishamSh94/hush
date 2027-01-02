plugins {
    id("com.android.application")
}

android {
    // The app's permanent ID on Google Play (owner 2026-12-20). Never change it once published.
    namespace = "app.hushparty"
    compileSdk = 36

    defaultConfig {
        applicationId = "app.hushparty"
        minSdk = 28 // Android 9: older devices often have a WebView too old for the game
        targetSdk = 36
        versionCode = 1
        versionName = "0.1"
    }

    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"))
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
}
