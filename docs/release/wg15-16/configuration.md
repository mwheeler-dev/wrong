# Wrong. Firebase and Android release configuration

Package identity remains `com.wrongapp.mobile`. Never replace the existing Google Play upload key with a newly generated key.

## Firebase owner steps

1. Create the dedicated Wrong. Firebase project. In Project settings → General, add an Android application with package **com.wrongapp.mobile**.
2. Download its `google-services.json`. Add the complete JSON as GitHub environment **android-release** secret **WRONG_GOOGLE_SERVICES_JSON**. For local builds, place it at `android/app/google-services.json` (ignored by Git).
3. Enable the Firebase Cloud Messaging HTTP v1 API. Create a service account authorized to send FCM messages for this same project, with the Firebase Cloud Messaging API Admin role. Generate its private JSON key and store it directly in Railway as **FIREBASE_SERVICE_ACCOUNT_JSON**. Do not paste it into chat, commit it, or place it in a `NEXT_PUBLIC_` variable.
4. The app service and the separate delivery worker need the same `DATABASE_URL` and Firebase service-account secret. Set **WRONG_PUSH_ENABLED=true** on both only when configured. The worker start command is `node --import tsx scripts/push-worker.ts`; use one replica. The database lease also prevents overlapping dispatchers from processing concurrently.
5. A newly installed Android build must contain the downloaded Firebase configuration. Existing APKs without Firebase remain safe: the native capability check prevents registration. Registration and permissions are initiated through Inbox → Notification preferences → Enable device notifications.
6. Verify a genuine event on the test device while foregrounded, backgrounded and closed, then sign out/revoke the session and verify no further push delivery. Deny permission and disable a category; verify those choices. Actual FCM transport/device delivery cannot be certified before these steps.

The queue persists one delivery per notification/device, retries transient failures with bounded exponential backoff, disables invalid tokens, applies current preferences and session revocation, and limits delivery to ten pushes/device/hour. Notification IDs become authenticated links; other accounts cannot open the underlying notification. Old pending deliveries expire after one day. Transport retries use the same Android notification tag to avoid duplicate trays. This is at-least-once transport; FCM cannot guarantee exactly-once delivery.

Optional scheduler alternative: POST `/api/internal/push-dispatch` with `Authorization: Bearer <PUSH_DISPATCH_SECRET>`. Set a separate random secret of at least 32 characters. Prefer the persistent worker; do not configure both unnecessarily.

## Android signing and version inputs

Owner must confirm the highest version code ever uploaded to Google Play. Choose an unused greater value. The signed-release workflow requires explicit `version_code` and `version_name`; it does not guess or automatically publish.

GitHub environment **android-release** secrets:

- `WRONG_UPLOAD_KEYSTORE_BASE64`: Base64 contents of the existing upload JKS.
- `WRONG_UPLOAD_STORE_PASSWORD`: Existing keystore password.
- `WRONG_UPLOAD_KEY_PASSWORD`: Existing `wrong-upload` alias password.
- `WRONG_GOOGLE_SERVICES_JSON`: Android Firebase app configuration above.

Run **Android signed release candidate** from Actions after version confirmation. It validates package/config inputs, syncs Capacitor, builds and lints the release, verifies the bundle signature, and uploads the AAB as an artifact. It never publishes to Play. Private inputs are removed after the job.

## Verified Android App Links

In Google Play Console → Setup/App integrity → App signing, copy the **app-signing certificate SHA-256 fingerprint** (not merely the upload certificate). Set Railway **ANDROID_APP_LINK_CERTIFICATES** to that colon-separated fingerprint. Comma-separated additional fingerprints are supported for a legitimate alternate signing certificate.

`https://www.wrong-app.com/.well-known/assetlinks.json` then advertises only the configured certificate(s) for `com.wrongapp.mobile`. Without the fingerprint it returns an empty association list; app-link verification remains blocked rather than claiming a fabricated association. Validate the HTTPS association and installed-app routing after the signed build is installed.

## Database and rollback

New tables are additive: NotificationSettings, PushDevice, PushDelivery, PushDispatchLease. New foreign keys use cascade deletion so account deletion does not leave device tokens behind. No scoring, prediction, account, existing notification or historical reflection rows are rewritten. Preview uses its existing dedicated guarded database. Before production rollout, verify the database backup and review the additive SQL. Rollback the web application to the previous deployment; retain the new tables/data rather than dropping them during rollback. Keep push disabled until verified.
