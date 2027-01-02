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
        versionCode = 3
        versionName = "0.3"
    }

    // The owner's key for Google Play. The file and its password are never in the project: release/build-release.ps1 asks for them.
    val keyFile = System.getenv("HUSH_KEY_FILE")
    val uploadPassword = System.getenv("HUSH_KEY_PASSWORD")
    if (keyFile != null && uploadPassword != null) {
        signingConfigs.create("upload") {
            storeFile = file(keyFile)
            storePassword = uploadPassword
            keyAlias = "upload"
            keyPassword = uploadPassword
        }
    }

    buildTypes {
        release {
            signingConfig = signingConfigs.findByName("upload")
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
