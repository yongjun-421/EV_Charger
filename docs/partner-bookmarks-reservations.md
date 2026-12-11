# Partner bookmarks and future bookings — 13 November 2026

## Reservation lock until release

The user confirmed that a reserved charger must be blocked for **all** booking times until the reservation ends or is cancelled. This applies to local chargers and simulated partner bays. Different dates, adjacent times and different connectors on the same partner EVSE cannot bypass the lock. Existing bookings can still be edited, and exact partner request retries return the same booking rather than creating a duplicate. Expiry is checked against the current time without requiring a background job. Local creation/edits lock the charger row; partner creation/edits lock the catalog location row before checking and saving.

Member-only availability endpoints return reserved charger/connector IDs without driver details. Local and partner forms show **Reserved · unavailable until released**, disable those choices and disable confirmation if the selected charger becomes reserved. Availability refreshes every five seconds while visible, pauses on blur/background and refreshes on return. Map details disable Reserve for later when every bay is reserved. Lookup failures keep the last received reservations and block submission until availability can be confirmed. Cancellation and expiry release availability automatically. Operational charging status and reservation eligibility remain separate; this change governs making another reservation.

Verification: all 179 app checks, 129 backend integration tests (1,208 assertions) and the Android development export passed. Checks cover attempts at another time/day, whole-bay protection across multiple connectors, cancellation/expiry release, changed availability while a form is open, outages, account switches and existing charging/booking ownership flows. Reload the app to test; no migration or native rebuild is required.

## Phone checks

Reload EVCharger, open a simulated partner charger on the map (or scan its QR label), and choose **Save to bookmarks**. The label changes to **Remove bookmark** when the save is confirmed. Return Home or open Bookmarks; the saved partner entry displays its provider and simulation label. Open it and check that the same partner location appears. Remove it from either its details or the Bookmarks list. Local station bookmarks keep their existing flow.

Select a partner charger on the map. With a fresh accurate position within 100 m, the panel immediately offers connector and vehicle selection plus **Start charging**, without requiring a reservation. Farther away, it offers **Reserve for later**. That form lets users choose a charger type/bay, a saved vehicle from the dropdown (car model and plate number only), and a future date/start/end time. Laravel preserves the chosen connector, checks vehicle compatibility and blocks overlapping bookings. **Booking saved** offers **Back to Home**. Bookings last 15 minutes to 4 hours and may start within 90 days. The API stores explicit timestamp offsets. Existing booking edits/cancellation and Open charger remain available.

The charger card no longer displays the no-real-charging/payment banner, successful provider-refresh message or Refresh provider information button. Availability still refreshes on focus and retries failures automatically; stale information continues to block Start. Simulation labels remain in the session, checkout and booking flows.

Vehicle-based creation sends location ID, selected connector ID, owned vehicle ID and start/end instants. Compatibility checks support CCS/CCS2 using Type 2 AC, while Type 2 and CHAdeMO remain restricted to supported standards. Exact connector choices are honored and overlaps rejected. Legacy requests without a connector can still use compatible automatic assignment. Duplicate requests include the selected connector in their identity. Vehicle ID, model name and plate are snapshotted, preserving display after vehicle edits/deletion. Existing bookings remain readable, editable and cancellable. No schema migration is needed. Vehicle choices on charging controls use the same dropdown.

The Check my location button has been removed from charging screens. The proximity watcher updates automatically, retries failed acquisition every ten seconds, and rechecks on app resume; actual Start still obtains a fresh fix and the backend enforces the existing 100 m rule. Map charger details track location to reveal immediate charging when nearby; reserving itself does not require proximity.

Latest verification: all 171 app checks, 9 backend reservation tests (99 assertions), and the Android development export passed. Coverage includes nearby immediate charging, distant reservation-only controls, removed card notices/buttons, dropdown labels, selected charger-type submission, compatibility/overlap checks, duplicate protection and Back to Home after saving. Reload the app to test; no migration or native rebuild is needed.

Home follow-up: the Reservations section now shows the nearest three local and partner bookings together. Tap a partner booking to bring that record to the top of Partner reservations. Use the Local/Partner links beside the heading for each full list. Home bookmarks and reservations remain available when another Home endpoint fails, and pulling down refreshes both sources.

Demonstrate an overlapping booking being rejected and an adjacent booking being accepted. Conflicts apply to the whole EVSE/bay, even if it has multiple connectors. Repeat the same submission and confirm there is one booking. During an active window, the owner's connector shows **Your booking** and another member sees it as unavailable. Laravel rejects a competing app user's start request. Refresh details when a booking starts, ends or is cancelled.

## Simulation boundary

These are app-managed future appointments in Laravel, not confirmed reservations at a real charging provider. No provider reservation command, reservation payment or reservation CDR is generated. OCPI's [RESERVE_NOW command](https://ocpi.github.io/openapi-specification/ocpi/2.2.1/roles/cpo-interface.html) concerns an immediate hold, so this future-date feature is separately labelled as a simulation rather than presented as that command.

Current charger availability and prices still apply when starting. A booking does not interrupt an existing charging session or automatically stop one at the end of the window. It controls competing starts through this app, not access by external clients of a real provider. Upcoming bookings do not block use before their window. Appointment expiry is evaluated from timestamps on each API request, without needing a scheduled job.

## Data and failure behavior

- Local station IDs and partner catalog UUIDs are separate bookmark identities. Saves are member-scoped and idempotent. Removed partner locations retain their saved name/identity and can be removed; they cannot silently open a replacement charger.
- Reservations retain the selected location, connector, EVSE and a display snapshot. The member and target cannot be changed by an edit. Ownership checks apply to list, detail, edit and cancel. Guests and admin tokens cannot use the member APIs.
- Booking creation and edits serialize on the location row and reject overlapping active/scheduled records. Repeated identical creates by the owner return the existing record. Cancellation leaves charging sessions unchanged. Stale catalogs and non-operational/removed locations cannot create a booking.
- Phone requests ignore late responses after account/focus changes. The partner details component remounts on an account change so another driver's booking information and pending actions cannot be reused. Home also guards its private library data across account changes.
- A network failure never displays a successful booking. Refresh the reservations list before retrying an uncertain write. Removed locations remain identifiable in the history and their future appointments remain cancellable.

## Installation and validation

Applied on this computer:

```
php artisan migrate --path=database/migrations/2026_11_13_000002_add_partner_bookmarks.php
php artisan migrate --path=database/migrations/2026_11_13_000003_create_partner_reservations.php
```

Both migrations preserve existing local bookmarks and reservations. The full Laravel integration suite passed 119 tests / 1104 assertions, including ownership, duplicate requests, time-zone round trips, overlap checks, expiry, removed targets and charging during an active appointment. Fixtures rolled back and charging/provider HTTP requests were mocked. All 140 mobile tests passed, covering bookmark status/navigation, source/account isolation, form double submission, reservation response validation, pagination, cancellation and late results. The final Android development bundle exported successfully. Physical phone acceptance remains pending.
