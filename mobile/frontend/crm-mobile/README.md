# crm-mobile

Native iOS/Android CRM app built with Expo and React Native. This is a separate app from the customer shopping app in `mobile/frontend`; it calls the existing Gateway endpoints used by the CRM website and does not add or change backend routes.

## Run locally

```powershell
cd mobile\frontend\crm-mobile
pnpm install --ignore-workspace
pnpm start
```

Use the Expo terminal shortcuts or `pnpm android` / `pnpm ios` to open a device or simulator. The project requires the Expo SDK 54 toolchain and a working Android or iOS development environment.

The API base defaults to `https://api.thegioithietbi.online`. To point it at another Gateway, set `EXPO_PUBLIC_GATEWAY_URL` before starting Expo, for example:

```powershell
$env:EXPO_PUBLIC_GATEWAY_URL = "http://192.168.1.10:4000"
pnpm start
```

## Order push notifications and app badge

The app registers an Expo push token after CRM login. `eas init` stores this app's EAS project ID in `app.json`; the app reads it automatically. You can override it with `EXPO_PUBLIC_EAS_PROJECT_ID` before building the JavaScript bundle. Configure Android FCM v1 and iOS APNs credentials for the EAS project. Android also needs the Firebase `google-services.json` file configured through `expo.android.googleServicesFile` before prebuilding or compiling the native app. For a local Android release build:

```powershell
.\android\gradlew.bat -p .\android app:assembleRelease
```

Push tokens are registered against the authenticated CRM user; the Gateway sends the current count of `pending` and `new` orders after order creation or status updates. The app also shows unread customer chat messages in the Tin nhắn tab and includes them in its app-icon badge while the CRM is open.

Ensure the `notification_devices` table exists in the notification service database. Rebuild and reinstall the native app after adding the `expo-notifications` config plugin. Push notifications require a physical device; they are not available in the iOS or Android simulators.

iOS supports the exact count sent in the push payload. Android app-icon badges are controlled by the device launcher and may appear as a dot or as a notification count; Android does not guarantee display of the exact pending-order and unread-message count.

CRM access and refresh tokens are stored with AsyncStorage. The app uses the same `/auth`, `/orders`, `/products`, `/inventory`, `/suppliers`, `/product-costs`, `/view-events`, `/history-logs`, `/user-profile`, and `/feature-settings` APIs as the web CRM. Supplier and purchase-cost sections remain restricted to users whose API profile role is `admin`.

## Included CRM areas

- Dashboard metrics, recent orders, live/hourly online presence, and shared Excel reports
- Order search, status updates, creation, and customer summaries
- Product listing and creation
- Inventory metrics and import, adjustment, reserve, release, sale, and return actions
- Admin supplier management and purchase-cost records
- View-event filters/statistics/history, activity log, profile, feature settings, and help

The layout uses native mobile controls; it is not an embedded copy of the CRM website.
