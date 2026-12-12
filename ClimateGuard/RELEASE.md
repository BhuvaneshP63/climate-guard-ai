# ClimateGuard release notes

## Community and location
Open /reports to submit a six-hour report. It is private until reviewed. Set CLIMATEGUARD_ADMIN_TOKEN to a random secret of at least 32 characters on the server, then use Admin review. Never put this in Vite or commit it. Use HTTPS. Use CLIMATEGUARD_COMMUNITY_DB for a writable SQLite path on a persistent volume with one service instance. Default disk data can disappear on redeploy. Community reports cannot establish official coverage.

The sharing link contains the decryption key. Only send it privately. Stop sharing to revoke access. Fresh updates require keeping the sender page active. The session lasts at most 15 minutes.

## Mobile
Open android in Android Studio with SDK 35, Gradle 8.9 and JDK 17. Build a debug APK with gradle :app:assembleDebug. This is an Android WebView client for the hosted app. Use Chrome for offline files and browser notifications. Check permissions and movement on physical phones before relying on navigation.

## Limits
Periodic background checks depend on browser support and scheduling. Recovery checks run when connectivity returns. No guaranteed closed-browser push. Offline street extracts depend on OpenStreetMap and Overpass availability. Only via-node restrictions are supported. Observe road signs and current official closures. Traffic requires authorized Google Routes access on the deployed origin.
