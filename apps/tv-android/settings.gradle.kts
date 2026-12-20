// The Hush Party app for Google TV / Android TV: a small Android app that shows hushparty.app/tv full screen.
// Not an npm workspace (no package.json). Build: see apps/tv-android/README.md.
pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "hush-party-tv"
include(":app")
