# Tender Copilot for Android

The Android application packages the existing React application with Capacitor. It uses the deployed Node API; MongoDB, document storage, Python/FastAPI, ChromaDB and LLM integrations stay on their existing servers. No backend or AI deployment changes are required by this implementation.

## Architecture review and approach

The repository has three runtime services:

| Service | Implementation and responsibilities | Android impact |
| --- | --- | --- |
| `client/` | React 19, Vite 7, React Router, Redux Toolkit, Tailwind, Axios; bearer-authenticated REST and fetch-based SSE | Bundle the same routes, UI, themes and business workflows with Capacitor 9 |
| `server/` | Express 5, Mongoose/MongoDB, scrypt passwords and HMAC session tokens, owner/role authorization, Multer uploads, local document storage, PDF/report generation, AI proxy calls | Reuse deployed HTTPS API without source changes |
| `ai-service/` | FastAPI, PDF/DOCX extraction and optional OCR, ChromaDB retrieval/embeddings, streaming RAG, risk/compliance/bid engines and LLM integrations | Remains reachable through the Node API only; no keys or database connection strings shipped to Android |

Reviewed routing, auth/session hydration, CORS, API and SSE clients, file upload/export call sites, layouts, environment configuration, backend auth/storage/AI boundaries, and Android scaffold/build dependencies. This was an architecture and compatibility review, not an exhaustive audit of every server/AI algorithm.

Capacitor avoids a React Native rewrite of the DOM-based application. The pre-existing Capacitor dependencies and Android scaffold were retained. Existing untracked workspace files and unrelated edits were left intact.

| Existing workflow | Android implementation |
| --- | --- |
| Login, registration, profile, admin roles, session expiration | Same API and route guards; native token persistence encrypted with AES-GCM using an Android Keystore key |
| Password help | Same administrator-assisted workflow already implemented by the server |
| Tender CRUD, dashboard, analytics, admin screens | Same React routes and API calls |
| PDF/DOCX uploads and company capability documents | Existing multipart requests and WebView system document picker; no broad storage permission |
| Extraction, requirements, citations, AI chat | Existing API routes and streaming `fetch`; native HTTP patching intentionally disabled to preserve streaming |
| Risk, compliance, company knowledge and bid editing/approval/history | Existing UI, authorization, data and backend logic |
| Original documents, extracted text, PDF/CSV/DOCX/JSON exports | Same authenticated blob requests; Android system Save as picker with chunked transfer to a temporary private cache file |
| Themes, marketing pages, settings | Existing frontend; mobile-only touch/viewport CSS and branded adaptive icon/splash |

## Source layout

```text
client/
  android/                      Open this directory in Android Studio
    gradlew, gradlew.bat         Committed Gradle wrapper
    variables.gradle            Android SDK/dependency versions
    app/build.gradle            App ID, version, target SDK, release signing
    app/src/main/
      AndroidManifest.xml       Internet only, cleartext/backup disabled
      java/com/tendercopilot/app/
        MainActivity.java       Splash and Android back dispatch
        TenderNativePlugin.java Encrypted sessions and system file saving
      res/                      Adaptive icons, splash and native resources
  capacitor.config.json         Local bundled origin and native configuration
  mobile.config.json            Public production API URL
  scripts/android-build.mjs     Isolated Android Vite build
  scripts/android-gradle.mjs    Cross-platform Gradle task launcher
  src/mobile/                   Native bridge, exports, navigation, mobile CSS
  test/                         Android bridge-contract and web-session tests
  dist-android/                 Generated Android frontend; ignored by Git
```

## Build prerequisites

Use Node 24 (tested locally), JDK 21, and Android Studio with a toolchain compatible with this scaffold's Android Gradle Plugin 9.4.1 / Gradle 9.8.2. Install Android SDK Platform 37, platform-tools and the build-tools requested by Gradle. The minimum Android version is API 26 (Android 8); target and compile SDK are 37. Android System WebView 107 or newer is required for the Vite output; older versions receive a bundled update-help page.

Set `JAVA_HOME` to the JDK directory and `ANDROID_HOME` to the SDK directory, or let Android Studio configure the SDK in the ignored `client/android/local.properties`. The first Gradle build needs network access to download its wrapper distribution and Maven dependencies. Dependency resolution and Java compilation have **not** been verified on this machine.

From the repository root:

```powershell
cd client
npm ci
npm run test:mobile
npm run android:sync
npm run android:open
```

In Android Studio, wait for Gradle sync, select an emulator or USB-debugging-enabled phone, and run the `app` configuration. The wrapper is also usable directly from `client/android` (`.\gradlew.bat` on Windows, `sh ./gradlew` on Unix).

Build a debug APK from `client/`:

```powershell
npm run android:debug
```

Expected output after a successful native build:

```text
client/android/app/build/outputs/apk/debug/app-debug.apk
```

Install it with:

```powershell
adb install -r android/app/build/outputs/apk/debug/app-debug.apk
```

Run `npm run android:sync` after frontend changes. It builds `dist-android` and copies it into Android assets. Running `npm run build` alone builds the original website into `dist` and does not update Android assets.

## API configuration and security

`mobile.config.json` contains only the public API base URL. The Android build ignores the general frontend `.env`, avoiding accidental use of a local development proxy. To target another HTTPS API, edit that JSON or set `ANDROID_API_BASE_URL` before building. The build rejects HTTP URLs, embedded credentials, query strings and fragments.

`capacitor.config.json` sets the local bundled hostname to `tender-copilot-woad.vercel.app` with HTTPS. This is a Capacitor local asset origin, **not** a remote `server.url`: the screens are included in the APK. This matches the existing website origin accepted by the API's CORS allowlist, preserving browser streaming and uploads without server changes. If deployment domains change, update this hostname and verify the API permits that exact HTTPS origin. Do not add broad `allowNavigation` entries or enable cleartext traffic.

Tokens stay in memory while the app runs; persisted Android tokens use authenticated encryption with a non-exportable Keystore key. Initialization completes before auth hydration. Logout/401 clear the in-memory session and queue encrypted storage removal. Android backups are disabled. Web sessions retain their existing localStorage behavior. An invalidated key causes a fresh login. Backend token lifetime/revocation semantics are unchanged.

Exports use Android's Storage Access Framework, which grants access only to the destination the user selects. Temporary private export files are removed after completion/cancellation, and stale export cache files are removed when the plugin loads. Files the user saves remain in the chosen location. Process termination during the picker may require retrying the export. No camera, microphone, media-library or all-files permission is requested because existing workflows do not require them.

Never place MongoDB credentials, session signing secrets, AI service keys, Groq/OpenAI keys, or release signing passwords in `VITE_*`, mobile JSON, or committed files. Frontend configuration is public. This conversion introduces no backend secrets.

## Signed release APK and AAB

Use a private signing keystore stored outside the repository. To create one, run the following and enter passwords interactively:

```powershell
keytool -genkeypair -v -keystore C:\private\tender-copilot-release.jks -alias tender-copilot -keyalg RSA -keysize 3072 -validity 10000
```

Provide these environment variables through your local secret manager or CI secret configuration:

```text
ANDROID_KEYSTORE_PATH       Absolute path to the private keystore
ANDROID_KEYSTORE_PASSWORD   Keystore password
ANDROID_KEY_ALIAS          Signing alias
ANDROID_KEY_PASSWORD       Alias password
```

Then, from `client/`:

```powershell
npm run android:release
```

Expected outputs:

```text
android/app/build/outputs/apk/release/app-release.apk
android/app/build/outputs/bundle/release/app-release.aab
```

Release assembly/bundling fails explicitly if signing variables are missing. Release minification is enabled and reflection rules preserve the local Capacitor plugin. Increment `versionCode` and `versionName` in `android/app/build.gradle` for subsequent releases. Keep the signing key backed up privately. No release key has been generated or committed here.

## Validation and remaining work

Implemented checks:

- Android production frontend build and Capacitor sync.
- Original web production build.
- Bridge-contract tests for session initialization, encrypted-storage failure/recovery, logout, lossless binary export chunking and cancellation cleanup; browser session regression tests.
- Live unauthenticated `/auth/me` returned 401 with the expected CORS origin. Login preflight returned 204 with that origin.

The native build was attempted and stopped with `JAVA_HOME is not set and no 'java' command could be found`. The standard Android SDK location is absent. **No APK/AAB was generated; Java compilation, Gradle dependency resolution, Android lint, installation and device execution remain unverified.** The initial health probe timed out; this does not establish database/AI health. No production users, tenders or documents were created for testing, and no authenticated test account was available.

Before distributing an APK, complete this device acceptance checklist with a test account and disposable documents:

1. Test API 26 and a current API device, gesture and three-button navigation, portrait/landscape, light/dark themes, and large text. Verify branded cold start, status/navigation bars and keyboard resizing.
2. Register/sign in, restart the app, verify session restoration, log out/restart, and test an expired token and a disabled account. Verify admin-only routes with both roles.
3. Upload PDF and DOCX from local storage and a document provider; inspect extraction, indexing, tables, requirements and citations. Repeat company-knowledge upload/deletion.
4. Stream AI chat, cancel a stream, navigate away, background/resume, and test airplane mode/reconnect and a server cold start.
5. Generate risk/compliance reports and bids, edit and approve sections, review version history, and exercise financial tables on narrow screens.
6. Save original files, extracted text, PDF, CSV, DOCX and JSON to Downloads and a document provider. Open exported files, cancel the picker, retry, and test a large file and low-storage failure.
7. Verify Back closes modals/navigation before navigating; at the root it backgrounds the app. Verify keyboard dismissal before navigation.
8. Run `.\gradlew.bat lint test connectedAndroidTest` with a device attached and build/install the signed release as well as debug; exercise plugin calls under minification. The scaffold's package-identity instrumentation assertion was corrected for this app; it is not an end-to-end workflow test.

The existing bundle produces a Vite size warning (about 800 kB uncompressed JavaScript); builds succeed. Device memory/performance and large-upload limits still need measurement. Online backend and AI capabilities require connectivity; this is not an offline replacement for those services.

References: [Capacitor local hostname configuration](https://capacitorjs.com/docs/v8/guides/autofill-credentials), [custom Android plugin registration](https://capacitorjs.com/docs/v8/android/custom-code). Implementation was also checked against the installed Capacitor 9 source.
