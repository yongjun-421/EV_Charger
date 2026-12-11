# Pre-charge cost estimates — 18 November 2026

## Phone flow

Trip Planner -> choose a vehicle -> set **Current battery level** -> choose the destination (use **Choose charger on map** to charge there) -> set **Charge battery to** -> **Plan trip**. Charger type is read from the vehicle; there is no charger type selector.

The trip result shows **Driving time**, **Charging time**, **Charging cost**, **Total time**, battery capacity, arrival battery and kWh needed at each planned charger. The map's local and partner charger cards have no separate estimate action. Planning uses the existing current-location permission when appropriate; it never reserves a connector, starts charging, creates a bill, deducts the wallet or contacts Stripe. Existing charging proximity and reservation rules are unchanged. An estimate does not claim a connector is available when the user arrives.

The server reads the owned vehicle's capacity and charger type and automatically matches a compatible connector at the destination station. It prefers the vehicle's primary type before a compatible alternative: CCS2 first for CCS2 models, with Type 2 as a compatible fallback; Type 2 and CHAdeMO models match their respective types. The automatically matched connector supplies its actual power and tariff. The vehicle card displays its charger type as read-only information, and the result identifies the connector used. No connector options request or manual selection is required before planning. Changing vehicles causes the next plan to use the new vehicle's stored model data.

Provider snapshots older than 15 minutes, or with a failed refresh, cannot supply a verified price. Trip Planner now automatically refreshes a stale selected partner's catalog before reading the destination, and refreshes potential partner stops when a stop is needed. Only connected simulated CPO partners are contacted; fresh snapshots are reused and each partner is attempted at most once per plan. The existing validated catalog synchronizer updates locations and tariffs together. A failed refresh retains the driving route with an explicit unavailable-price reason. Missing power, incomplete tariffs and unsupported pricing also retain their specific reasons. Returning to Trip Planner and pressing Plan trip recalculates a previously displayed result.

For a non-charger destination, any required intermediate stop is automatically matched using the vehicle's compatible types. Reservation and actual charging rules are unchanged. For a route requiring a stop, the summary includes that stop and any charging at the destination. A direct route without a charger has zero planned charging and explains how to select a destination charger. If arrival battery already meets the target, no charging or session fee is added. Missing power/prices remain unavailable rather than appearing as free or instant charging. A genuine zero local energy fee remains valid.

## Assumptions and supported prices

Energy to add = max(0, owned vehicle capacity × target battery / 100 − battery energy remaining after the drive). Road distance uses the configured consumption (currently 20 kWh/100 km). Charging time uses connector rated power; real charging curves, vehicle limits and losses can change it. Pricing starts at the expected arrival time, including an earlier charging stop's duration if applicable, and uses Asia/Kuala_Lumpur daily rate boundaries. Unknown power is not replaced with an assumed value. A current-location arrival within 40 metres skips the driving loop while still calculating charging. Manual origins continue to request road directions. Planning does not prove the phone is physically at the charger; navigation and charging retain their own fresh location checks.

Partner estimates use the existing DemoBilling calculator, including MYR ENERGY/TIME/FLAT components, one-time fees, daily start/end time windows, billing increments and per-line VAT/cent rounding. Energy is allocated proportionally across the same explicit rate boundaries as the simulator's completed bill. Only a single complete tariff per connector is supported. Missing rate coverage, partial/unsupported restrictions, non-MYR pricing, caps, unknown power and periods outside tariff validity cannot produce an estimate.

Local estimates use the local charger's stored MYR/kWh fee with the same rounded energy-cost calculation as local charging; no additional tax or fees are invented. Membership/voucher discounts are not estimated. All estimates are informational and do not freeze the price of a later session.

Input accepts positive numbers with up to two decimal places. Energy is limited to 10,000 kWh and duration to 10,080 minutes, with both resulting quantities also limited to seven days and 10,000 kWh. Time conversion uses milliseconds and energy uses millionths of a kWh. Amounts round to cents through the existing billing policy.

Example fictional DC tariff: 10 kWh at MYR0.50/kWh + MYR1 session fee + MYR0.36 tax = **MYR6.36**. At 50 kW the estimated duration is 12 minutes. This is not a real provider tariff or tax recommendation.

## API

All endpoints require a signed-in mobile member. Guest/admin requests are rejected. Trip Planner uses:

- `POST /api/mobile/trips/recommendations`: existing vehicle, origin/destination and `current_soc`/`target_soc`; optional `destination_charger: {source, id}` and `use_current_location`. The current app sends no manual connector or standard fields. The server resolves the station to catalog coordinates and automatically chooses from the owned vehicle model's compatible connectors. Response `trip.charging_estimate` includes per-stop and total kWh/minutes/MYR estimates and the chosen connector. Drive duration remains separate in `trip.total_duration_min`. Optional `connector_standard` and `destination_connector_id` remain validated for older clients, including station membership and vehicle compatibility; they are not used by the current form.

The calculator endpoints are also retained for independent verification:

- `GET /api/mobile/charging/estimate-options/{source}/{id}`: sources `local` (station ID) and `ocpi` (catalog UUID) retain separate identities. Returns public station/connector choices and reasons an estimate is unavailable.
- `POST /api/mobile/charging/cost-estimate`: `source`, `location_id`, `connector_id`, `mode` (`energy`/`duration`) and `value`. Reads current catalog data and returns an estimate; no records are created.

Partner reads lock in the catalog synchronizer's partner/location/tariff order. Quotes never accept client-supplied prices, fees or taxes. Trip Planner also reads battery capacity and connector power from stored records. A connector from another location is rejected. Saving a trip stores its total estimated cost; reopening a saved trip retains the existing warning to replan with the current battery and pricing rather than presenting old charging estimates as current. No migration or native rebuild is required.

## Verification

Automatic vehicle charger matching: 207 app tests and 167 backend integration tests (1,581 assertions) passed. Focused TypeScript checking of the summary and trip models passed. The manual selector and its hook have been removed. Phone visual/acceptance testing remains with the user.

Automatic pricing refresh follow-up: all 173 backend integration tests (1,611 assertions) passed. New checks cover stale/fresh partner targeting, local and hidden destination guards, possible charging stops, refreshed tariff totals, failed refresh explanations, unchanged session/payment/reservation counts and one attempt per partner per plan. Live simulated catalog refresh restored valid quotes for the configured AC/DC/CHAdeMO connectors; the deliberately incomplete demo tariff remains unavailable.

Automatic matching checks create the AC connector before the DC connector and confirm a CCS2 model still gets the DC power/tariff; changing to a Type 2 model uses the AC power/tariff. Missing compatible connectors are rejected, and the CCS2-to-Type 2 compatible fallback remains supported. Stored model data takes precedence over extra client-supplied type data. App checks verify the charger type is read-only, no selector is rendered, Plan trip needs no manual connector choice, and requests carry the vehicle and station rather than manual connector fields. Older explicit-selection API requests remain covered for identity, compatibility and pricing.

Trip-specific checks cover owned capacity instead of submitted capacity, energy consumed driving to a charger, current/target percentages, combined intermediate/destination charging, nearby zero-drive arrivals, incompatible destinations, unknown power, stale pricing and off-peak rates at arrival. Planning leaves session/CDR/reservation/wallet top-up counts unchanged. Arrival still requires the separate Continue to charging action.

Backend integration tests check DC fees/VAT, duration conversion, AC time charges, billing increments, day/night boundaries, exact-boundary endings, local/free rates, unsupported and missing prices, ownership of connector identity, member access and unchanged counts of sessions/CDRs/reservations/wallet/payment records.

App checks cover result arithmetic/identity, no requests for invalid quantities, stale/late responses, cleared results when inputs change, source-specific map links and result rendering. Focused TypeScript checking passes. The full app/backend suites and Android development export are recorded in the chat. Actual phone appearance and user acceptance remain to be checked.
