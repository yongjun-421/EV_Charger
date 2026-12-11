# EV charger app: report-to-code comparison

Reviewed 28 October 2026. Scope: the React Native mobile app in `C:/EV_Charger`, its Laravel mobile API in `C:/evcms-web/ev-charging-backend`, and the three supplied senior reports. This is a feature implementation audit, not full acceptance testing or an audit of every admin-web feature. Application code and business data were not changed for this review.

## How to read the status

- **Verified basic flow**: supported by the user's successful phone test and/or the existing automated tests.
- **Implemented, unverified end to end**: screens, requests, routes and substantive backend logic exist. This does not establish correct behavior on the phone.
- **Partial**: some of the requirement exists, but there is a concrete missing action, integration or behavior.
- **Missing**: no corresponding mobile implementation was found in the reviewed source.
- **Setup blocked**: code exists but the present local environment lacks necessary data, credentials or running services.

The reports' statements that a system was completed or tests passed describe the seniors' environment. They do not establish that the copy installed on this computer works with its new database.

## Report scope

| Report | Relationship to this code | Main reference sections |
|---|---|---|
| Tan Yann Shew, 212 PDF pages | React Native: station locator, reservations, trip planner, notifications, support | Requirements: PDF pages 57–58 (printed 49–50); limitations: PDF pages 203–204 (printed 195–196) |
| Tan Yoong Soon, 243 PDF pages | React Native: accounts/vehicles, charging, payments, loyalty, membership, referrals | Requirements: PDF pages 74–77; implementation: 143–169; limitations: 234–235 |
| Muhammad Ridwan Bin Tambring, 271 PDF pages | Separate Huawei/HarmonyOS version, sharing overall feature concepts and backend | Team split: PDF page 23; requirements: 66–68; limitations and future work: 259–260 |

The Huawei app should not be counted as delivered in this React Native checkout. The reviewed project uses Expo/React Native, Google Maps and Firebase messaging; the native Huawei project was not found in the reviewed roots. Ridwan also identifies full HMS integration as future work.

## Current environment: confirmed facts

The read-only database check found 2 members and **zero** stations, chargers, vehicle brands, vehicle models, vehicles, FAQs, membership plans, membership tiers, vouchers, promotion programs, reservations and charging sessions. Missing catalog records explain many empty screens and prevent a realistic charging demonstration.

- Laravel and Expo were running during the audit.
- Mail transport is `log`: reset emails are saved locally, not delivered to inboxes.
- Backend Stripe secret/public-key environment entries are missing. Existing client-side configuration is not proof of a usable payment account.
- Both backend push-notification credential paths checked are missing; FCM environment settings are missing.
- No Laravel queue worker, scheduler, OCPP service, or project chat socket server was found among running PHP/Node processes.
- Chat points to `192.168.1.35:3001`, whereas the mobile API uses this computer at `192.168.50.4:8000`.
- Broadcasting is configured as `log`, not a live broadcast transport.
- Trip recommendations call an external Render-hosted API. Its availability, ownership and response compatibility were not tested; no recommendation-service source was located in the reviewed repositories.

## Feature checklist

| Feature from the reports | Current classification | What exists / what remains |
|---|---|---|
| Email/password registration and login | Verified basic flow | Screens and Sanctum API exist. User confirmed phone registration/login; backend tests verify account initialization and login. |
| Profile overview, wallet/points/plan/tier balances | Verified API reads; phone coverage incomplete | Six profile APIs pass for a new account even when no tier/plan is configured. This is profile viewing, not profile editing. |
| Logout | Implemented, unverified end to end | App logout action and backend logout route exist; session invalidation across clients was not tested in this audit. |
| Google sign-in | Missing | Login/register Google buttons have no action handler. The unfinished integration was rolled back at the user's request. |
| Password-reset OTP | Partial / broken | Form, send/reset routes, mail class and OTP storage exist. The restored validator looks in `users`, while mobile accounts are in `members`; mail delivery is also unconfigured. Previous fixes were rolled back at the user's request. |
| Edit name, email, phone and avatar | Missing in mobile flow | Profile Settings is commented out; no mobile profile-update route was found. Admin profile functionality is not a substitute for a member editing their own profile. |
| Account deletion and MFA | Missing in mobile flow | No corresponding member screens/routes found. Email recovery OTP is not an implemented MFA login flow. Account deletion is additionally described in Ridwan's scope. |
| Add/edit/delete/default vehicle | Implemented; setup blocked | Mobile screens and backend operations exist. Brand/model catalogs are empty, so the intended selection flow cannot be fully exercised. |
| Language, font size, light/dark preference | Missing | Settings exposes notification preferences and logout; Language and Profile Settings are commented out. |
| Personal usage dashboard | Partial | Time, spending, energy and CO2 summaries exist. No full interactive analytics/chart flow was found. A time-unit mismatch also needs fixing: API returns minutes, UI formats them as seconds. |
| Station map, details, search, filters | Implemented; setup blocked | Map markers, station details, search and availability/power/connector/rating filters have API support. No local station/charger data. Maps credentials and phone behavior need validation. |
| Live station availability | Partial | Backend status fields/OCPP support exist, but the map fetches when opened or filters change; continuous availability polling/subscription was not found there. Physical charger integration remains unverified. |
| Bookmark stations | Implemented, unverified end to end | Add/list/remove and station bookmark-status requests and backend routes exist; needs station data. |
| Navigation to stations | Implemented, external dependency | Google map directions and external Google Maps/Waze launch code exist; needs a valid destination and working map services. |
| Create/edit/cancel reservations and history | Implemented, with gaps | Screens and APIs exist; station-hours and overlap checks exist. Needs station/charger data. Backend create/update validation does not enforce all report expectations such as a future date and minimum 30-minute duration. |
| No-show cancellation and reservation reminders | Partial / setup blocked | Scheduled commands implement a 15-minute no-show check and set a 24-hour ban. Scheduler is not running, push credentials are absent, and enforcement of `banned_until` was not found in the mobile reservation create/update path. |
| QR scanning and manual charger selection | Partial | Camera scan-to-activation exists. Manual entry includes a hardcoded `CHARGER` -> charger 12 shortcut and forwards a seven-character string as an ID; a general charger-code lookup needs completing/verification. |
| Start/stop charging and live session view | Implemented prototype; setup blocked | Activation calls remote start; session screen polls every five seconds and calls remote stop. Requires charger records, vehicle, funds/card and OCPP charger/simulator connection. None of those operational dependencies were demonstrated here. |
| Session history and cost summary | Implemented, unverified end to end | History, billing summary, discounts and finalize-payment API exist. No session records are present. |
| Automatic fault codes/troubleshooting during charging | Partial / not established | Backend error handling exists, but a complete mobile fault-code-to-guidance/support flow matching Yoong Soon's requirement was not found. |
| Wallet, top-ups and saved cards | Implemented; setup blocked | Wallet retrieval, Stripe SetupIntents/PaymentIntents, card save/default/delete and top-up logic exist. Stripe credentials are missing; no payment was attempted. |
| Dedicated third-party e-wallet integrations | Not established | In-app wallet and card flows exist. No dedicated Touch 'n Go or equivalent mobile integration was found. An in-app balance is not the same as an external e-wallet provider. |
| Downloadable receipt/invoice PDF | Missing in mobile flow | Session cost/history UI exists, but no member receipt export/download screen or mobile API route was found. Admin chat PDF exports do not satisfy this requirement. |
| Charging points, point history, voucher browsing/claim/redemption | Implemented, unverified end to end | Point service, voucher APIs/UI and payment-side earning hooks exist. Empty rewards/program data and unavailable charging/payment flow block a realistic test. |
| Daily login/check-in reward | Missing | No daily claim UI/API or daily reward trigger was found, despite being in Yoong Soon's requirements. |
| Membership plans, paid subscription, tiers and discounts | Implemented; setup blocked | Plan list/checkout, subscription record, point tiers and payment discounts exist. Plan/tier tables are empty; payment setup is incomplete. |
| Membership renewal and expiry reminders | Partial | Repurchasing a plan can create a new record, but currently ends an active plan immediately. No dedicated renewal extension flow or automated membership-expiry reminder trigger was found. Generic scheduled notification infrastructure is not proof of this specific feature. |
| Referral code generation, entering at signup, invitee list | Implemented basic flow | Unique code generation, optional referral linkage and invitee listing exist. Automated tests verify referral linkage, not reward distribution. |
| Copy/share referral code | Missing action | Referral page's Copy Code handler is `onPress={() => {}}`; sharing was not found. |
| Referral missions, post-signup code entry, automatic rewards | Partial | Promotion/reward infrastructure exists, but no mobile post-signup entry or pending/completed/failed mission dashboard was found. Mobile registration emits `ON_X_REFERRED_REGISTRATIONS`, which differs from the supported referral condition names; charging emits `ON_X_CHARGES`, with no call site found for the referral-specific first-charge events. Reward wiring needs correction/testing. |
| Basic trip recommendation, cost/route display, save/history/delete | Implemented, external dependency | Inputs, external recommendation request, route decoding, trip/waypoint saving and previous-trip UI exist. Needs vehicle data and the external recommendation service. |
| Custom trip stops and preferred charging network | Partial / missing | UI can add stop fields, but the recommendation payload uses only first/last locations. It sends `preferred_speed: "any"` and no preferred-network choice. Route processing assumes one recommended charger stop. |
| FAQ, station reviews, fault reports and app feedback | Implemented, unverified end to end | Mobile forms and persistence APIs exist. FAQ catalog is empty; station reviews/reports require stations. |
| Live support chat | Implemented; setup blocked | Socket.IO client, chat UI and server source exist. Client host points to an old IP and socket server is not running. Needs an available support/admin side for a complete test. |
| Notification preferences and device-token save | Verified basic logic/API | Existing tests pass for token authentication and storing by member ID. This does not prove push delivery. |
| Push alerts and notification history | Partial / setup blocked | Firebase receiving/sending code and event hooks exist. Backend credentials/workers are missing. History is only the latest 20 locally stored notifications under one shared storage key, not a complete account-specific server history. |
| Physical charger integration, live payments, production hosting, offline operation | Not delivered/verified as production features | Reports explicitly describe simulated chargers, test payments, local hosting and limited offline support. Real hardware/payment and broader device testing remain separate work. |

## Concrete source evidence

Mobile:

- [Google login button](C:/EV_Charger/app/login.tsx:110) and [registration button](C:/EV_Charger/app/register.tsx:163): no Google action.
- [Settings](C:/EV_Charger/app/settings.tsx): profile/language options commented out.
- [Referral screen](C:/EV_Charger/app/referral.tsx): empty Copy Code action and simple invitee list.
- [Trip request](C:/EV_Charger/src/viewModels/NewTripViewModel.tsx): first/last waypoint payload and external recommendation request.
- [Route handling](C:/EV_Charger/src/viewModels/DisplayRouteViewModel.tsx): one charger stop, persistence and navigation.
- [Chat configuration](C:/EV_Charger/src/services/ChatService.tsx:4): old server address.
- [Map](C:/EV_Charger/app/(tabs)/map/map.tsx): station fetching and filter dependencies.
- [Manual charger input](C:/EV_Charger/app/(tabs)/qr.tsx): hardcoded shortcut and ID forwarding.
- [Charging polling](C:/EV_Charger/app/ongoingSession.tsx:109): five-second polling.
- [Notification storage](C:/EV_Charger/src/utils/storage.tsx): shared local key and 20-item limit.

Backend:

- [Mobile routes](C:/evcms-web/ev-charging-backend/routes/api_mobile.php): exposed feature endpoints.
- [OTP validation](C:/evcms-web/ev-charging-backend/app/Http/Requests/V1/Auth/OTPRequest.php:29): incorrect mobile-account lookup table.
- [Registration/referral triggers](C:/evcms-web/ev-charging-backend/app/Services/V1/Auth/UserAuthService.php).
- [Promotion conditions](C:/evcms-web/ev-charging-backend/app/Services/PromotionService.php:187).
- [Payment and points](C:/evcms-web/ev-charging-backend/app/Services/V1/PaymentService.php:98).
- [Membership subscription](C:/evcms-web/ev-charging-backend/app/Services/V1/MembershipPlanService.php:27).
- [Reservation controller](C:/evcms-web/ev-charging-backend/app/Http/Controllers/Api/V1/Reservation/ReservationController.php) and [request validation](C:/evcms-web/ev-charging-backend/app/Http/Requests/V1/Reservation/StoreReservationRequest.php).
- [Scheduled work](C:/evcms-web/ev-charging-backend/routes/console.php), [no-shows](C:/evcms-web/ev-charging-backend/app/Console/Commands/CheckNoShows.php).
- [Charging/dashboard controller](C:/evcms-web/ev-charging-backend/app/Http/Controllers/Api/V1/ChargingSessionController.php:207).

## Validation performed and limits

- Existing mobile tests: **3 passed** (persist login before publishing state, wait for session before token sync, resync same device token for a different user).
- Existing Laravel integration tests: **7 passed, 53 assertions** (registration/referrals, login, initial account records, profile API reads, notification-token authorization/storage). Test transactions roll back.
- Read-only database/configuration/process checks as described above.
- Requirements and limitations extracted page by page from all three PDFs; representative requirements/limitations pages visually checked.
- No real payments, emails, push messages, charger commands or new demo-data seeding performed. No full device walkthrough, load test, real hardware test or external recommendation-service test performed.

Additional defects observed: reservation detail/cancel look up records without a member ownership check in those controller methods; current reservation requests authorize unconditionally. This needs correction before shared-user deployment. The dashboard duration unit mismatch also means nonempty-data behavior needs tests. These findings are not a comprehensive security audit.

## Suggested order of remaining work

1. Populate a small, controlled demo catalog: stations/chargers, vehicle brands/models, FAQs, tiers/plans, vouchers/programs. Review seeders before using them; do not blindly seed or reset the existing database.
2. Test vehicle -> station -> reservation -> history on the phone, fixing validation, authorization and time-unit defects.
3. Configure a charger simulator/OCPP connection and test start -> progress -> stop -> summary.
4. Set up test payments, chat and notification credentials/services; validate each independently. Push currently uses Firebase messaging, separate from the Google-login work that was rolled back.
5. Complete the missing product features: referral copy/reward wiring, profile editing/preferences, daily rewards, receipt exports, trip stop management and membership renewal/reminders.
6. Keep Google login/password-reset changes rolled back until the user chooses to resume them. Their present defects are documented here, not repaired.

Source PDFs: `C:/Users/wongy/Downloads/RSD_MuhammadRidwanBinTambring_FinalReport (1).pdf`, `C:/Users/wongy/Downloads/RSD_TanYannShew_Fulltext (1).pdf`, `C:/Users/wongy/Downloads/RSD_TanYoongSoon_Fulltext (1).pdf`.
