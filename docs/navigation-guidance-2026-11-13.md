# Upcoming turns and remaining travel time

New and reopened trips, map-to-charger routes and reroutes carry road maneuver steps and driving duration from the Laravel routing service. The route cache uses a separate guidance key so old responses without steps are not reused.

While navigating, a blue card shows the upcoming maneuver, road name where available, distance to that maneuver and estimated remaining driving time. Instructions advance as GPS moves along the route. For a trip with a charging stop, the card targets the stop first and switches to the destination after Continue after charging. Rerouting replaces geometry, instructions and time together. The card hides old guidance while off route, recalculating, at arrival or showing a GPS error.

Time is an estimate based on route-step durations and progress along the road geometry. It excludes live traffic and charging time. Missing or invalid turn data produces an explicit fallback; route duration can still supply an approximate remaining time. Spoken guidance is not included.

Validation completed:

- All 100 mobile tests passed, including turn progression, charging-stop continuation, replacement instructions after rerouting, malformed guidance and card visibility.
- All 16 backend navigation/planning/saved-route tests passed (114 assertions), using rollback-based test data.
- Android development export completed at `tmp/navigation-guidance-export`.
- A live public Kuala Lumpur route returned 24 steps and 817.8 seconds. Laravel normalization and the mobile parser both accepted it; the first instruction and a 14-minute estimate were generated successfully.

Phone acceptance: reload the app, create or reopen a trip, then Start navigation. Confirm the turn arrow, distance and time appear, advance with movement, and change after a wrong turn. The current display has not yet been visually verified on the phone.

Routing field reference: https://project-osrm.org/docs/v5.24.0/api/#routestep
