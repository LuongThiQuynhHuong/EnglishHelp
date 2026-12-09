# Networking and Authentication

## How the phone reaches the API
`EXPO_PUBLIC_API_BASE_URL` (in `MobileApp/.env`, template `.env.example`) is the only setting. It is read and validated in `src/config/env.ts` and inlined into the bundle by Expo at build time, so **restart Metro (`npm start`) after changing it**. The server address the app uses is shown on the "cannot reach the server" screen.

| Mode | Backend `.env` | MobileApp `.env` | Extra step |
|---|---|---|---|
| Android emulator | default `HOST=127.0.0.1` | `EXPO_PUBLIC_API_BASE_URL=http://localhost:3000/api/v1` | `adb reverse tcp:3000 tcp:3000` (again after every emulator restart) |
| Phone on the same Wi-Fi (LAN) | `HOST=0.0.0.0`; allow port 3000 in the Windows firewall for **private** networks only | `EXPO_PUBLIC_API_BASE_URL=http://<PC-LAN-IP>:3000/api/v1` | Phone and PC on the same network; revert `HOST` afterwards |
| Phone over USB | default | `http://localhost:3000/api/v1` | `adb reverse tcp:3000 tcp:3000` works for a USB-debugging phone too |

`adb reverse` makes the device's `localhost:3000` reach the PC's `localhost:3000`, so the backend can stay on loopback. Without it, `localhost` on the emulator is the emulator itself (the emulator's alias for the host is `10.0.2.2`, which also works with `HOST=127.0.0.1`).

The backend's warnings for LAN use apply in full ([Backend local-setup.md](../../../Backend/AI/Rules/local-setup.md#using-the-app-from-another-device)): no rate limiting, no password reset, and over plain HTTP the session cookie can be read by anyone on the network. Use it only on a trusted private network.

### Plain HTTP in development
Android blocks cleartext HTTP by default. `app.config.ts` turns it on through `expo-build-properties` (`android.usesCleartextTraffic`) **only when `EXPO_PUBLIC_API_BASE_URL` is not `https://`**. A build pointed at HTTPS refuses cleartext again. This is a native setting: it takes effect after a native rebuild (`npm run android:run`), not after a Metro reload.

HTTPS to a development backend with an `mkcert` certificate does not work from a phone out of the box: Android apps do not trust user-installed CAs. That would need a network security config; it is not set up.

## Session: the native cookie jar
No backend change was made for mobile (decision 2026-12-08, recorded in [Backend auth.md](../../../Backend/AI/Features/auth.md)). The API sets `eh_session` (HttpOnly, SameSite=Lax, Path=/api/v1, 30-day sliding expiry) exactly as for the browser:

- `httpClient` sends every request with the cookie: `fetch` with `credentials: 'include'`, multipart uploads through `XMLHttpRequest` with `withCredentials = true` (React Native's networking drops cookies when it is false, `NetworkingModule.kt`). In Expo SDK 58 the global `fetch` is `expo/fetch`; on Android its OkHttp client uses the same `ForwardingCookieHandler` (`expo/android/.../fetch/ExpoFetchModule.kt`), so both paths share one cookie store. The app never reads, stores or logs the cookie.
- CORS and `SameSite` are browser rules; a native client is not subject to them. The backend's `originCheck` accepts requests without an `Origin` header, and React Native sends none.
- Image URLs (`GET /images/:key`) also need the cookie. `VocabularyImage` uses React Native's `Image`. On Android, both `fetch` and image loading forward cookies through React Native's `ForwardingCookieHandler`, which is backed by the system `CookieManager` (source: `react-native/ReactAndroid/.../modules/network/NetworkingModule.kt` and `modules/fresco/FrescoModule.kt`, RN 0.88.1). Seen working on the Android emulator (2026-12-09).
- "Signed in" means `GET /auth/me` answered 200 (`AuthProvider`). 401 from `/auth/me` means signed out; a 401 from any other endpoint means the session ended, and the unauthorized handler clears the cache and the route guard shows the sign-in screen.
- Log out: `POST /auth/logout` (the server ends the session and clears the cookie); local data is dropped even if that request fails.

Seen on the Android emulator (2026-12-09, [testing.md](testing.md#last-run)): the cookie survives killing and reopening the app, and an uploaded image loads on the detail screen. **Not proven yet:** the same on a phone on the LAN, and anything on iOS.

## Uploads use XMLHttpRequest
Expo SDK 58 replaces the global `fetch` with `expo/fetch` (`expo/src/winter/runtime.native.ts`, unless `EXPO_PUBLIC_USE_RN_FETCH=1`). Its FormData conversion rejects React Native's `{ uri, name, type }` file parts with `Error: Unsupported FormDataPart implementation`, so the image upload and the backup import never left the phone. `httpClient` therefore sends a `FormData` body with React Native's `XMLHttpRequest`, which streams the file from disk (decision 2026-12-09; the global switch back to React Native's fetch was rejected because it changes every request). All other requests stay on `fetch`.

## Timeouts
React Native's OkHttp client sets no connect, read or write timeout (`OkHttpClientProvider.kt`: "No timeouts by default"), and `expo/fetch` builds on it. A server that never answers therefore leaves a request waiting forever: on the emulator a connection to the PC's closed port gets no answer, and a PC firewall or a wrong LAN address does the same. `httpClient` aborts an ordinary request when the response headers have not arrived within `REQUEST_TIMEOUT_MS` (15 s, `config/constants.ts`, decision 2026-12-09) and reports it as a network error ("Cannot reach the server"). Uploads and the backup export have no timeout: a large backup can take longer. The caller's own cancel signal still works and stays silent.

## Sign in with Google
The backend verifies the Google ID token's audience against `GOOGLE_CLIENT_ID`, the **Web** client ID. A native sign-in library must therefore request the token with `webClientId` = that Web client ID (`EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID`). Android additionally needs an Android OAuth client in the same Google Cloud project, bound to the package `com.englishhelper.mobile` and the signing certificate's SHA-1. The app never uses that Android client ID; Google matches the app by package and SHA-1. The debug build is signed with the React Native template's shared `debug.keystore` (SHA-1 `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`); a release build needs its own keystore and a second Android client. Status: [auth.md](../Features/auth.md#sign-in-with-google).

## Security rules
- Never log request bodies, passwords, cookies or tokens (`no-console` allows only warn/error, and those must not include them).
- Never store credentials or tokens in AsyncStorage or files.
- `.env` is git-ignored; only `.env.example` is committed. `EXPO_PUBLIC_*` values end up in the app bundle, so only public values (the API URL, the Google client ID) may use that prefix.
