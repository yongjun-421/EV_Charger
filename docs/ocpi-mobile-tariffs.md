# OCPI partner stations and tariffs

## Current flow

Login -> **Map** -> tap a charger pin. The existing local charger card now shows its provider. Partner pins open provider details, connector selection and prices directly in the map's bottom panel. Swipe the panel up to read all pricing conditions. **Show partner chargers** fits the map to the partner pins.

The separate Home tariff card has been removed. The previous /roamingStations route redirects to the map so saved links still work. The standalone tariff route remains available for older direct links.

The mobile app reads Laravel's saved OCPI catalog. Laravel pulls Locations and Tariffs over authenticated HTTP from the separate local simulator. The simulator represents fictional charging operator **MY-SIM (CPO)**; Laravel represents the driver's service provider **MY-FYP (EMSP)**. Simulator stations display a simulation label. This is not a connection to a commercial charging network.

The screen displays connector availability, power where known, currency, energy/session/time/parking price components, billing increments, tax information, conditional prices and source/received timestamps. It does not calculate a final bill or collect payment. Available simulated connectors now offer Start demo charging; see ocpi-demo-charging.md.

## Mobile API

All routes require the existing member Bearer token:

- GET /api/mobile/roaming/locations: visible partner stations and freshness warnings.
- GET /api/mobile/roaming/locations/{uuid}/tariffs: normalized connector and tariff details.
- POST /api/mobile/roaming/refresh: fetch local simulated partners' catalogs; limited to six requests per minute. Read the returned message and reload saved data: HTTP 200 alone does not mean every partner synchronized successfully.

Stable app UUIDs map to partner/country/party/location identities. OCPI partner tokens stay on the backend. The station-list response includes validated numeric latitude/longitude and connector summaries for map filters. Local stations and OCPI locations have separate identities and marker keys; they are not guessed to be the same station by name or proximity. Local pins use the saved station operator; OCPI pins use the received provider data.

Partner pins follow the availability, maximum power and connector filters (CCS/SAE maps to CCS2). Partner locations have no local reviews, so a minimum-star filter excludes them. Simulated providers remain labelled in the selection panel. Refresh provider information updates prices and the map summaries.

Each charger card shows its connector type and all supplied price components before selection. Different conditional prices stay on separate lines; no cheapest rate is substituted for the complete tariff. Select a connector directly in the priced option cards. The separate detailed-pricing section was removed at the user’s request. Local charger cards also display their saved connector type and energy fee, or an unavailable-price label.

The map panel begins with a radio selector labelled Choose a connector. Demo Park Charging has three available options: Type 2 (22 kW, daytime/overnight prices), CCS2 (50 kW) and CHAdeMO (50 kW). The two DC options use MYR 0.50/kWh plus MYR 1.00/session before the fictional tax. Selection highlights the matching connector. Starting requires the separate Start demo charging button; selection alone does not start or reserve a bay.

The provider supplies readable pricing labels. Demo Park Charging shows 22:00–06:00 (next day) at MYR 0.30/kWh and 06:00–22:00 at MYR 0.45/kWh, in Asia/Kuala_Lumpur time. These replace the ambiguous numbered rule headings. The two time periods have different rates; they are not added together. All demo prices exclude the fictional 6% VAT. Final session-cost calculation is still outside this display milestone.

src/models/TariffModel.ts defines and validates the display contract. RoamingService, TariffService and useTariffViewModel handle requests and UI state. The old fixture is available only through explicit /tariff?mode=demo; API errors never fall back to it.

## Freshness and failures

- Refresh retrieves the full paginated Locations/Tariffs catalog. A complete valid snapshot is saved atomically; failed or incomplete downloads cannot delete previously saved information.
- Missing tariffs produce a pricing warning and no invented zero price.
- Hidden locations and removed EVSEs are excluded from the mobile catalog.
- Disconnected partners, failed refreshes and data received more than 15 minutes ago are marked potentially out of date. This is a freshness warning, not a guarantee of real-time availability.
- Unknown connector power remains unknown. Tax and pricing restrictions remain visible; the app does not decide which conditional rate applies.

## Run and demonstrate

Keep Laravel (8000), PostgreSQL (5432), the simulator (9000, loopback only) and Expo running. Backend setup is documented in C:/evcms-web/ev-charging-backend/OCPI_CONNECTION.md.

1. Open Map and tap Show partner chargers. Two simulated station pins should appear with default filters. Tap either pin to view its provider details; the map remains behind the panel.
2. Demo GreenCharge Hub: Bay 1 shows MYR 0.50/kWh plus MYR 1.00/session; Bay 2 shows MYR 0.40/kWh plus MYR 2.00/hour. The displayed 6% tax is fictional test data.
3. Bay 3 is unavailable and has no available tariff. Demo Park Charging has daytime/nighttime price conditions.
4. Refresh after changing the simulator catalog to retrieve new information. Updates are pull-based, not live push updates.
5. Stop the simulator and refresh: saved stations/prices remain visible with warnings. Restart it and refresh to restore current data.

For automated actual-HTTP scenarios, run `php tools/ocpi-partner/verify-catalog.php` from the backend while Laravel and the simulator are running. It checks price/status changes, outage and a missing tariff, restores the prior simulator scenario, and saves a normalized sample in ignored .local/ storage.

## Validation

On 30 October 2026, the backend integration suite passed 31 tests / 201 assertions; the mobile data/authentication tests passed 10 tests. Actual-HTTP simulator scenarios passed, and the resulting Laravel payload passed the mobile runtime parser. Expo successfully exported the Android development bundle (2,277 modules). Physical Android navigation, scrolling and accessibility still require device verification; bundle compilation is not a device UI test.

Run mobile checks with `node --test tests/auth-session.test.cjs tests/tariff-data.test.cjs`. Map checks additionally cover coordinate validation, connector filters, provider identity and exclusion of removed connectors. On-device acceptance: select each pin, switch connectors, expand/scroll the panel, refresh, and confirm local station navigation still works.

After the map integration on 30 October 2026: 11 mobile tests and 13 catalog integration tests (91 assertions) passed, and the Android development bundle exported successfully (2,278 modules). Device interaction has not been verified remotely.

Session/command simulation is now implemented; see ocpi-demo-charging.md. Final charging records and demo billing are also implemented for newly started sessions. Bills appear only on the completed session screen; connector prices remain in the map selector. Real-provider credentials, HTTPS deployment and interoperability testing are separate prerequisites for a real network connection.

