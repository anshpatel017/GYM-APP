# Releasing

Nothing here has been published, and nothing should be without the owner
saying so. This is the recipe, not a instruction to run it.

## Android

### Building

```
cd android
./gradlew :app:assembleRelease
```

Output: `android/app/build/outputs/apk/release/app-release.apk`.

`gradle.properties` sets `reactNativeArchitectures=arm64-v8a,armeabi-v7a`,
so the libraries compiled from source — `libexpo-modules-core.so` among
them — are built for those two only. Prebuilt libraries (Hermes, fbjni,
Fresco) still ship for all four ABIs, so an x86_64 APK *looks* complete and
then dies at startup with

```
TypeError: Cannot read property 'EventEmitter' of undefined
```

because `globalThis.expo` is installed by the missing native library. To run
on an x86_64 emulator, build for it explicitly and leave the shipped config
alone:

```
./gradlew :app:assembleRelease -PreactNativeArchitectures=x86_64
```

### Signing

The release currently falls back to the **debug keystore** from the React
Native template. Google Play will not accept it. To sign with a real upload
key, generate one:

```
keytool -genkeypair -v -storetype PKCS12 -keystore gymmane-upload.jks -alias gymmane -keyalg RSA -keysize 2048 -validity 10000
```

Keep the file **outside the repo** and put its details in
`~/.gradle/gradle.properties` — never in the project, never in version
control:

```
GYMMANE_UPLOAD_STORE_FILE=/absolute/path/to/gymmane-upload.jks
GYMMANE_UPLOAD_STORE_PASSWORD=…
GYMMANE_UPLOAD_KEY_ALIAS=gymmane
GYMMANE_UPLOAD_KEY_PASSWORD=…
```

`app/build.gradle` picks these up automatically and signs the release with
them; with them unset it falls back to the debug key, so the build still
works for anyone without the key. Losing this keystore means never being
able to update the app under the same listing, so back it up.

### Application id

The RN build uses `com.gymmane.app.rn` **on purpose**, so it installs
beside the Flutter app rather than replacing it during the migration. The
version matches Flutter exactly (1.4.0, code 5).

Shipping this as the real GymMane means changing `applicationId` to
`com.gymmane.app` — and it must then be signed with the *same* key as the
existing Flutter release, or Play will reject the upload. That is a decision
for the owner, not a build step.

### What the APK must not contain

The release carries no `INTERNET` permission, and that is a promise the app
makes to its users ("Everything stays on your phone"). Check it after any
dependency change:

```
aapt2 dump permissions app/build/outputs/apk/release/app-release.apk
```

Nothing should list `android.permission.INTERNET`. The permissions that are
expected: POST_NOTIFICATIONS, READ/WRITE_EXTERNAL_STORAGE,
RECEIVE_BOOT_COMPLETED, SCHEDULE_EXACT_ALARM, USE_EXACT_ALARM,
USE_FULL_SCREEN_INTENT, VIBRATE, WAKE_LOCK.

## iOS

Not built. It needs macOS, and the bundle id is still a placeholder.

## Licence

GPL-3.0, and the "Based on GymMane by InlitX" attribution stays visible in
the app. Any release has to carry the source offer the licence requires.
