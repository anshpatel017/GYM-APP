# Privacy & Permissions

GymMane is offline-first with no backend, account, analytics, ads, tracking,
remote config or cloud sync. The migration must preserve this. Core features
must work in airplane mode.

## Hard rules for the RN build
- **No `INTERNET` permission in the Android release artifact.** `app.json` lists `INTERNET` and `ACCESS_NETWORK_STATE` under `android.blockedPermissions`. This must be re-verified on the **merged** release manifest and the final APK/AAB after every dependency change — a native dependency can contribute permissions.
- No ads/analytics/telemetry SDKs. No Firebase/GMS. Notifications use `@notifee/react-native` specifically to avoid Firebase Messaging that `expo-notifications` can pull in on Android.
- No remote fonts/images/config: Nunito and all assets are bundled.
- Media (photos, videos, custom exercise art, alarm sounds) stays in app-private storage.

## Android permissions to carry over (from the Flutter manifest)
`POST_NOTIFICATIONS`, `POST_PROMOTED_NOTIFICATIONS`, `SCHEDULE_EXACT_ALARM`, `USE_EXACT_ALARM`, `VIBRATE`, `USE_FULL_SCREEN_INTENT`, `RECEIVE_BOOT_COMPLETED`, `WAKE_LOCK`, and `WRITE_EXTERNAL_STORAGE` capped at `maxSdkVersion=28`. Each is justified by the rest-alarm, its full-screen notification, reboot recovery of scheduled alarms, or legacy gallery save. Nothing else.

## iOS usage strings
`NSCameraUsageDescription`, `NSPhotoLibraryUsageDescription`, `NSPhotoLibraryAddUsageDescription` are seeded in `app.json` (the Flutter iOS template was missing them). No location, contacts, or tracking strings.

## Web
No server, no account. Data lives in the browser (IndexedDB/OPFS). After install/cache, no external request should be needed; verify the offline shell loads with the network disabled. Document storage-eviction risk and recommend regular ZIP backups.

## Verification checklist (run before any release build — NOT yet done)
- [ ] `aapt dump permissions` / merged-manifest review shows no `INTERNET`.
- [ ] Dependency license + permission audit after `expo install`.
- [ ] Network capture in airplane mode: zero outbound requests during core flows.
- [ ] No secrets embedded (no keys/tokens — the app has none).
- [ ] F-Droid feasibility + reproducible-build assessment (RN+Expo makes this materially harder than the Flutter build; may require a custom recipe or a non-F-Droid channel). ⚠️ Owner decision.
