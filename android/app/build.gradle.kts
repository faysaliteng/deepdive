plugins { id("com.android.application") }

android {
    namespace = "com.swoopdive.app"
    compileSdk = 36
    buildToolsVersion = "36.0.0"

    defaultConfig {
        applicationId = "com.swoopdive.app"
        minSdk = 30 // AccessibilityService.takeScreenshot and "Enter" as an action of a field came with Android 11
        targetSdk = 36
        versionCode = 1
        versionName = "0.1.0"
    }
    buildTypes {
        // The test build has a name of its own, so it stands beside the real one. The AI that only reads from a script is in src/debug and in no other build.
        debug { applicationIdSuffix = ".debug"; versionNameSuffix = "-test" }
        release { isMinifyEnabled = false }
    }
    compileOptions { sourceCompatibility = JavaVersion.VERSION_17; targetCompatibility = JavaVersion.VERSION_17 }
    buildFeatures { buildConfig = true }
    lint { abortOnError = true; checkReleaseBuilds = false; warningsAsErrors = false }
    testOptions { unitTests.isReturnDefaultValues = false; unitTests.isIncludeAndroidResources = true; unitTests.all { it.systemProperty("maven.repo.local", gradle.gradleUserHomeDir.resolve("caches/robolectric").path); it.maxHeapSize = "2g"; it.testLogging { events("failed", "skipped"); showStandardStreams = true; exceptionFormat = org.gradle.api.tasks.testing.logging.TestExceptionFormat.FULL } } }
    packaging { resources.excludes += setOf("META-INF/*.kotlin_module", "kotlin/**", "DebugProbesKt.bin") }
}

// The app itself needs nothing but Android and Kotlin's own library.
dependencies {
    testImplementation("junit:junit:4.13.2")
    testImplementation("org.json:json:20250517") // on the phone this is a part of Android
    testImplementation("org.robolectric:robolectric:4.18.1") // Android's own code on the computer, for the service, the box and the pointer
}
