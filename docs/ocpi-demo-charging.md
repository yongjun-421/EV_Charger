# Simulated OCPI charging

Payment update (18 November 2026): new OCPI checkout payments now deduct the app's test wallet and save a verified payment receipt. Stripe sandbox top-ups use PaymentSheet and server verification. Historical confirmation-only payments are preserved and labelled separately. See [wallet payment setup and acceptance](wallet-payments.md); this supersedes payment-confirmation-only descriptions below. Your own matching Stripe sandbox keys are still required for phone acceptance.

Current scope update (13 November 2026): the user confirmed that a real provider is unavailable and the project will proceed with simulation. Real-provider integration is future work, not a blocker for this milestone. See [current progress and remaining acceptance work](progress-2026-11-13.md).

The agreed FYP scope, confirmed on 12 November 2026, uses MY-SIM and MY-DRV as simulated OCPI providers while the collaborating company prepares its OCPI capability. Acceptance testing and report evidence cover these simulated provider flows and their stated assumptions.

## Try it on the phone

1. Keep the phone on the same Wi-Fi as the computer. Keep Expo, Laravel, PostgreSQL and the OCPI simulator running.
2. Open Map -> Show partner chargers -> select a demo station. Nearby users (within 100 m with a fresh accurate fix) can immediately select a connector and vehicle and Start charging without booking. Farther away, use **Reserve for later**.
3. To reserve, choose the charger type/bay, vehicle from the car-model/plate dropdown, and a future date/time. The selected connector is checked for compatibility and overlap. The saved-booking page has **Back to Home**.
4. At the charger, use the nearby map controls, **My reservations -> Open charger**, or its connector QR. Select a vehicle and press **Start charging**. Location updates automatically without a Check my location button. The app returns to Home; its **Ongoing Session** card first shows a waiting state.
5. After the provider confirms its Session, the Home card changes to Charging. Energy, simulated battery percentage and the running Cost estimate below Connector power update about every five seconds while Home is open.
6. Tap **Stop charging** on Home and confirm. In the normal simulator scenario, stopping completes and the final CDR is created immediately; checkout reads the completed session and verified **Final bill** on its first requests. Tap **Continue to demo payment** and confirm. The simulated payment status is saved with the bill and appears when you reopen it. The demo does not deduct a wallet balance. An explicit delay/failure scenario still requires actual stop confirmation and a verifiable final bill before payment.
7. Return to Home for pending/active charging. Open **Session History** from the map or Profile for completed sessions and saved bills. If you leave checkout while stopping, the pending-stop card on Home offers **View checkout**.

### Home charging controls (13 November 2026)

The redundant Charging session page is removed from normal navigation. Legacy chargingSession/demoSessions links redirect to Home. New simulated and local starts return to Home, and its ongoing cards expose a confirmed Stop charging action. Local stops continue to the inherited summary; simulated stops continue to the dedicated payment checkout. Completed simulated history entries open checkout directly. Home guards duplicate stop taps, stale confirmations, account changes and late results after leaving the screen.

The simulator supplies a running `total_cost` using the same tariff calculation as its final CDR (fees, time/energy increments, rate windows and VAT). This preview does not create or save a final CDR. The app labels Cost as an estimate and displays an unavailable amount when missing/invalid; an actual zero is shown as MYR 0.00. Saved billing snapshots and final-bill verification/payment remain unchanged. The simulator was restarted to load the preview, preserving its existing sessions; a live read of the existing Charger C session returned an active session and a MYR cost without a provider warning.

Verification: 35 focused app checks, 9 simulator reading/billing checks and 17 backend charging tests (148 assertions) passed. This includes waiting for stop confirmation before fetching a final bill, duplicate payment protection, paid-button removal, source-specific stopping and integer accessibility values for fractional battery percentages.

Follow-up: Home navigation uses `replace('/(tabs)')` without `dismissAll()` so a root navigator does not receive an unhandled POP_TO_TOP action. Normal simulated STOP_SESSION jobs now settle synchronously before their command acknowledgment, without waiting for the callback interval. Start confirmation retains its existing simulated delay. An optional integer `stopDelayMs` (0–30000) preserves delayed-stop testing; reject/fail/withheld-bill scenarios cannot invent a payable record. Checkout fetches the bill immediately for a completed session; if a stop is genuinely pending it checks again after one second rather than five. Navigation/checkout/Home-stop checks: 8 passed. Simulator stop/reading/billing checks: 13 passed.

## Normal app experience (11 November 2026)

### Charger proximity (13 November 2026)

Starting local or simulated charging requires a current position within 100 m of the selected charger's stored coordinates. GPS accuracy must be no worse than 50 m; readings older than 15 seconds or more than 5 seconds ahead of the server clock are rejected. Location permissions, disabled GPS, missing charger coordinates and stale fixes block Start. Charging controls track location while focused/foreground, update automatically and retry failed acquisition without a manual location button. Starting requests a fresh position again, so a saved trip's arrival state, QR code or cached map dot cannot enable starting after the driver has left. Watchers and timers are released when the panel closes or the app backgrounds. The watcher never opens a permission/settings dialog automatically. Map reservation panels do not require proximity or create a watcher.

Both start endpoints require `driver_location` with numeric latitude/longitude/accuracy and a millisecond timestamp. Laravel compares the fix with its own local station or OCPI catalog coordinates before creating a session, sending a command or updating a booking. Coordinates are used for this check and are not added to charging snapshots. Reserving a future charger and stopping an existing charge do not require proximity. Local activation checks location before the payment flow and again before sending Start. This is a phone-GPS proximity check, not hardware proof of location.

Verification: all 166 app checks passed, along with 33 backend charging/reservation/library tests (341 assertions) and the Android development export. Tests cover the 99.5 m / 100.5 m boundary, permission denial, disabled GPS, stale/future or inaccurate fixes, moving away before the fresh Start check, no commands/session/payment side effects on rejection, and watcher cleanup on blur. A focused TypeScript check found only the existing AuthContext/BookmarkService typing errors; no errors were reported in the new proximity model, location service or hook. Reload the app; no database migration or native app rebuild is required.

### Battery display (13 November 2026)

New simulated sessions save a demo starting battery of 50% and the selected vehicle model's capacity. If capacity is missing, the demo assumes 60 kWh and labels that assumption. After the provider confirms a meter reading, battery percentage is `50 + delivered kWh / capacity kWh * 100`, capped at 100%. This is simulated progress, not an OCPI or vehicle state-of-charge reading. Older sessions without these saved assumptions retain an unknown percentage.

Home's ongoing card shows the green battery ring, percentage remaining to full, energy delivered, connector rating, cost estimate and elapsed clock. The ring animates between server readings and the bolt pulses during confirmed active charging. No local timer invents additional energy or battery percentage. Animations stop on blur/background, stale readings, pending stop and completion; reduced-motion settings disable animation. The elapsed clock freezes at the last reading during refresh failures. Reaching 100% in the demo display does not automatically send a stop command: use Stop charging on Home, then checkout's bill/payment flow.

Verification: 21 focused mobile checks and 16 backend charging tests (136 assertions) passed; Android development export passed. The focused TypeScript check reports inherited AuthContext typing errors (including the existing token use); it reported no errors in the shared card, progress model or session service. Phone acceptance: start a **new** simulated session, wait for Charging, check the ring and remaining percentage, use View ongoing charging on Home, then reopen the card and stop/pay as before. Sessions started before this change retain unknown battery percentage.

Android decimal-percentage fix: a phone render at 50.1% exposed that native accessibility range fields accept integers. The shared card now supplies a range of 0–1000 with `round(percent * 10)` as its value, while the visible label, ring and accessibility text keep the original one-decimal percentage. A component regression checks both Home and details variants at 0, 50.1, 50.2, 99.9 and 100%. All 17 focused progress/session checks passed. This requires an app reload; the existing session can be reopened.

Vehicle selection: new OCPI demo starts require an explicit saved vehicle selection. The member-owned vehicle list reloads on returning to the panel, including after Add Vehicle. Loading errors, an empty list or an unselected vehicle block Start; selecting a connector alone never starts charging. Laravel validates ownership and existence before sending any command, and snapshots vehicle ID, model name and plate alongside the station/connector. These details appear on Home, session details and combined history and survive later vehicle edits/deletion. Existing sessions without vehicle snapshots remain readable/stoppable and are not assigned a guessed vehicle. No schema migration is required. Vehicle details are kept in the local session record and are not added to the outgoing OCPI command. This selection does not establish physical connector compatibility or supply battery readings.

Verification: 14 charging integration tests (118 assertions) and 14 focused mobile vehicle/session tests passed. Android export was checked. A live simulator smoke run was intentionally skipped because an existing session was active; the smoke script was updated to use and verify a temporary owned vehicle when next run on an idle simulator. Phone selector interaction remains to be verified.

Home totals and Session History now combine local app sessions and simulated OCPI sessions in one view, without separate Demo/App tabs. Existing completed simulations appear automatically; no copying, relabelling as real charging, or database migration is needed. Each source record appears once, and simulated records retain a small simulation/no-payment label. The original ongoing-session card design is retained, and Start charging, Stop charging and Final bill use the normal app wording.

The app uses GET /api/mobile/charging/dashboard, GET /api/mobile/charging/history and GET /api/mobile/charging/history/{source}/{id}. Records remain scoped to the signed-in member. Missing bills stay pending/unavailable rather than becoming zero-cost sessions. Home reconciles pending demo bills as before. The older demo-only endpoints remain available for compatibility, but no longer supply the main totals/history view.

A real provider will be a separate OCPI partner, preserving the simulated provenance of existing records. These shared screens can show its stored records, but real-provider credentials, connection configuration, command/session handling and tariff/billing compatibility still require integration and testing. This does not yet enable real charging or payments.

The local phone API address currently uses 192.168.100.208:8000 in src/api/client.tsx; Expo runs on port 8081. If the computer changes Wi-Fi/address, update that API host and reopen Expo using the new address. The simulator remains on computer-only port 9000.

This is simulation only. Completed sessions include a calculated demo bill and a saved final charging record (CDR). Demo checkout saves a confirmation timestamp without debiting a wallet. The displayed energy is generated at the chosen connector's nominal power over elapsed time. Prices remain visible in the connector selector; the removed separate price-details section has not been restored.

## Implemented flow

The map provider panel uses Bottom Sheet's own touchables for Android gesture compatibility ([library guidance](https://gorhom.dev/react-native-bottom-sheet/troubleshooting)). Opening a simulated station or returning from a session refreshes provider information before enabling Start. Closing the panel clears its selection so reopening reloads it. The first available connector with active prices is selected by default; an existing user selection is preserved during refresh. Disabled Start buttons now explain the specific stale/occupied/unavailable/missing-price condition. Refresh failures keep cached data marked stale and cannot enable charging. `tests/demo-start.test.cjs` covers these eligibility and refresh cases.

### Home ongoing session

Leaving the demo screen does not stop charging. Home's Ongoing Session area now discovers the signed-in member's pending/active demo session, reconciles it with the provider and shows its station, provider, selected connector, status, energy and elapsed time. Tap the card to reopen that specific demo session and stop charging there. The original charging-session card remains available for native sessions.

The demo card uses the original circular indicator and side-by-side charging statistics layout. Energy appears inside the ring, with charging time, cost and rated connector power beside it. Battery percentage and a live cost estimate are not supplied by the demo API: these display a dash, and the ring remains neutral. The verified final cost is available after completion. The layout stacks on larger accessibility text settings.

The demo card refreshes on returning to Home, pull-to-refresh, and every five seconds after the previous request finishes while Home is focused and the app is in the foreground. Elapsed time uses the last confirmed reading. Outages retain the last reading with a warning; failed lookups do not display "No Ongoing Session". Completed/failed sessions disappear from this area and remain in Demo sessions. Account changes clear the card and late responses are ignored.

Manual check: start a demo session, return to Home, confirm the selected connector and increasing energy, tap the card to reopen it, stop charging, and return Home to confirm the ongoing card clears. Focus/account/background/outage behavior and session lookup are covered by `node --test tests/home-demo-session.test.cjs tests/roaming-session.test.cjs` (11 passing tests). Physical phone rendering still needs verification.

### Earlier demo-only totals (31 October 2026; superseded by the combined view above)

The initial four-statistics card had Demo sessions and App sessions tabs. Its demo-only GET /api/mobile/roaming/dashboard route remains available and includes all completed simulated sessions, not only the latest 30 history entries. Active, pending-start/stop, failed, other-member and non-simulated sessions are excluded from that legacy endpoint. The current app instead uses the combined charging dashboard described above.

Energy is summed in millionths of kWh, durations in milliseconds before conversion to seconds, and verified bill totals in integer cents. The demo CO₂ figure reuses the original app's 0.58 kg/kWh coefficient as an explicitly fictional assumption; it is not a measured or validated emissions-saving claim. Missing final bills are not counted as zero cost. The card shows pending and legacy-unavailable bill counts; verified demo cost can be a partial total until pending bills arrive. Old sessions without billing snapshots still contribute confirmed time and energy.

Home refreshes totals while focused/in the foreground, on returning to Home and on pull-to-refresh. It retrieves pending final bills one at a time with bounded attempts per session and focus cycle; one unavailable record does not block later records. Saved totals remain visible with a warning on request failure. Account changes clear prior data and late responses are ignored. Open Demo sessions from the card to inspect individual records.

Verification: 4 new backend dashboard tests (36 assertions), the 52 existing backend checks, 6 focused mobile dashboard/ongoing-session tests and the Android development export passed. The actual-HTTP charging smoke test now checks active-session exclusion, completed time/energy with pending cost, and final cost matching the verified bill during a provider outage. Phone rendering remains to be checked manually.

### Earlier demo-only history (31 October 2026; superseded by the combined view above)

Profile -> Session History now opens Demo sessions, alongside the original App sessions tab. The Home dashboard's history link opens this page too. Each completed demo entry displays the saved station, provider, selected connector, start/end dates, elapsed time, energy and verified final cost. Tap it to open that exact session and bill, including records older than the recent-30-session list. Returning to History refreshes the first page and its bill states; use Load more to browse older entries again.

The member-only GET /api/mobile/roaming/history endpoint returns 20 records per page with a forward cursor ordered by creation time and UUID. New records arriving while browsing do not shift older pages. Only completed simulated sessions owned by the member are included; active/failed/native records and other accounts' history are excluded. Saved CDR totals are returned without contacting the provider. Pending and legacy-unavailable costs remain null, and a verified zero cost remains a valid zero. Opening session details can retrieve a pending CDR. Raw token/pricing payloads are never returned by History.

Refresh failures retain already loaded entries with a warning. Load-more failures can be retried. Account changes and navigation invalidate pending requests; refresh cannot accidentally append an older in-flight page. Original app history remains separate and now shows request errors explicitly.

Verification: 3 backend history tests (33 assertions) and 14 focused mobile history/session tests passed, plus Android development export. The actual-HTTP smoke test verifies active-session exclusion and completed history with the correct connector and final bill, including while the provider's billing endpoint is unavailable. Physical phone navigation and scrolling still require user verification.

Mobile member request -> Laravel -> authenticated OCPI START_SESSION/STOP_SESSION -> simulator CommandResponse -> authenticated asynchronous CommandResult -> Laravel polls the simulator's Sessions endpoint -> mobile progress screen.

An ACCEPTED command response does not turn the UI into Charging or Completed. Only a matching provider Session confirms those states. Session matching uses partner identity, authorization reference, location, EVSE, connector and the member's opaque APP_USER token identity. OCPI tokens stay on the backend.

Laravel stores demo sessions separately from existing charging/payment records. Each member can have one open demo session and each EVSE one open demo session, enforced by database constraints and locked start operations. Only the owning member can read/stop a session. Admin tokens do not grant access through these member routes.

Member routes:

- GET /api/mobile/roaming/sessions: most recent 30 demo sessions.
- POST /api/mobile/roaming/sessions: start using location UUID and connector display ID.
- GET /api/mobile/roaming/sessions/{uuid}: retrieve and reconcile provider session data.
- POST /api/mobile/roaming/sessions/{uuid}/stop: request stop.
- GET /api/mobile/roaming/sessions/{uuid}/bill: retrieve a verified final bill, or an explicit pending/unavailable state.
- POST /api/mobile/roaming/sessions/{uuid}/bill/payment: confirm the signed-in member's simulated payment for an already verified bill. Apply migration `2026_11_11_000001_add_demo_paid_at_to_ocpi_charge_records.php` before testing checkout.

Commands are not automatically retried after a timeout. If delivery is uncertain, keep the pending session and check its status; do not create another start. A fresh ACTIVE reading after an unconfirmed stop's deadline permits an explicit stop retry. Unresolved starts remain pending for operator investigation instead of falsely releasing a possibly occupied charger. Current demo callbacks do not implement production delivery guarantees.

Provider outages retain the previous readings with a warning. Older, decreasing or mismatched readings are rejected. Callback handling is authenticated, partner-scoped and idempotent for the current command. Delayed callbacks for replaced commands cannot change the current operation. A completed session cannot return to active.

## Backend setup

From C:/evcms-web/ev-charging-backend:

```powershell
./Scripts/Start-LocalBackend.ps1
```

In another terminal, apply the additive session migration once:

```powershell
php artisan migrate --path=database/migrations/2026_10_30_000001_create_ocpi_charging_sessions_table.php
php artisan migrate --path=database/migrations/2026_10_30_000002_create_ocpi_charge_records_table.php
node tools/ocpi-partner/server.mjs --connect
```

Restart an already-running simulator after changing its code. Do not run a second instance on port 9000. The --connect handshake updates discovered endpoints; old cached discovery from the catalog-only milestone does not include Commands/Sessions/CDRs.

The simulator saves sessions and queued command results in ignored .local/ocpi-simulator-charging.json, preserving state through restarts. Optional ignored .local/ocpi-charging-scenario.json supports offline, rejectStart, rejectStop, failStart, failStop dropCallbacks, cdrOffline and withholdCdr flags. Remove that scenario file after manual failure testing. Do not delete session state to clear an uncertain start without first checking its actual simulator status.

## Verification and limits

On 30 October 2026, 52 backend integration tests (395 assertions), 17 mobile tests and 6 simulator billing tests passed. The Android development bundle exported successfully. The live smoke test `php tools/ocpi-partner/verify-charging.php` verified start, duplicate prevention, correct connector, increasing energy, an outage, stop, completion, session retrieval the asynchronous result callback, a delayed CDR, a billing outage, final bill verification and offline retrieval of a saved bill using actual HTTP. It removes its temporary member and completed backend session afterward; it preserves unresolved sessions for recovery.

Physical Android interaction still needs user verification. This is a local OCPI subset: Commands supports START_SESSION/STOP_SESSION, Sessions supports pulling generated records. No Tokens synchronization, reservations, smart charging preferences, credit CDRs/refunds, real provider onboarding or production deployment is included.

## Final demo bill

Map -> Show partner chargers -> choose an available connector -> Start demo charging -> Stop demo charging. When the session is Completed, its Final demo bill shows energy/time/session fee lines, billed quantities, tax and total. Reopen it from Demo sessions. Start a NEW session to test billing: older sessions without a saved tariff snapshot deliberately show unavailable.

The simulator freezes its location, connector and tariff at start, then creates an immutable CDR at completion. Energy is simulated at constant nominal power and allocated across daily tariff boundaries. Laravel independently recalculates the result using its own start-time snapshot and verifies partner, session, token, location, connector, timestamps, energy and totals before saving it. The public response excludes token and raw CDR payloads. Duplicate identical records are idempotent; changed records cannot overwrite a saved bill.

Supported demo pricing is MYR ENERGY/TIME/FLAT, explicit VAT, daily time windows in Asia/Kuala_Lumpur and a single tariff per connector. ENERGY and TIME increments round once per session using the final component's step; the extra quantity is assigned to the final applicable line. Money uses integer arithmetic: each line's pre-tax amount rounds half-up to cents, then its VAT rounds half-up to cents. This is our stated demo rounding policy, not a universal OCPI accounting requirement. Unsupported restrictions/caps, inconsistent totals and missing snapshots produce unavailable, never a fabricated zero bill. The calculator is not a general production tariff engine.

Example fictional DC bill: 10 kWh × RM 0.50 + RM 1.00 session fee = RM 6.00, plus RM 0.36 demo tax = RM 6.36. Off-peak prices switch at 06:00 and 22:00 Malaysia time. No wallet or payment records are created.

Pending CDRs are polled up to six times per focused load, then require Refresh sessions. Saved verified bills remain readable when the provider is offline. This is pull-based local simulation; production CDR delivery/reconciliation, credit records, settlement and real-provider interoperability remain future work.

Backend checks: run the integration suite and node --test tools/ocpi-partner/billing.test.mjs. Live check: php tools/ocpi-partner/verify-charging.php. Mobile checks: node --test tests/*.test.cjs.

References: [OCPI CDRs](https://github.com/ocpi/ocpi/blob/release-2.2.1-bugfixes/mod_cdrs.asciidoc), [OCPI Tariffs](https://github.com/ocpi/ocpi/blob/release-2.2.1-bugfixes/mod_tariffs.asciidoc).

References: [OCPI Commands](https://github.com/ocpi/ocpi/blob/release-2.2.1-bugfixes/mod_commands.asciidoc), [OCPI Sessions](https://github.com/ocpi/ocpi/blob/release-2.2.1-bugfixes/mod_sessions.asciidoc).
