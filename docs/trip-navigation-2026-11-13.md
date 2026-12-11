# Trip planning and navigation update — 13 November 2026

- New Trip defaults to Current location. Plan trip requests a fresh foreground GPS position; opening the form does not start location tracking. Change permits a typed starting address, and Use my current location restores GPS mode.
- Existing location permission is reused. GPS acquisition has a 15-second timeout and rejects positions older than 15 seconds or with accuracy worse than 50 metres. Errors remain in the planning dialog; no guessed origin is submitted.
- Active navigation continues to reroute after leaving the route. It also detects substantial backwards progress along the same route, using accurate fixes and a threshold of at least 100 metres (increased for poorer accuracy).
- Automatic rerouting immediately requests directions from an accurate watcher position no older than five seconds. There is no six-second confirmation delay or second GPS acquisition for these fresh fixes. Older or inaccurate fixes require a GPS refresh. Failed attempts retain 30-second retry spacing, but successful updates do not delay the next wrong turn. Small position jitter does not trigger rerouting. Replacing a route resets its progress reference, and unvisited charging stops remain in the requested route.
- Both navigation screens explain automatic updates; Update route now and Retry route remain available.

Validation: all 92 mobile tests passed, including new coverage for GPS/manual trip origins, permission denial, stale/inaccurate GPS, GPS timeout, backwards travel, temporary position jumps and resetting progress after rerouting. The Android development bundle exported successfully to `tmp/current-location-navigation-export`. Phone acceptance for these changes is still required. Automatic navigation operates while the navigation screen is active in the foreground and requires the backend/routing service to be reachable.

Immediate-rerouting follow-up: the navigation tests now expect a request on the first accurate off-route fix, without advancing the clock or requesting another GPS fix. They also cover a second wrong turn immediately after success, refreshing older GPS positions, cancellation on returning to the route and paced retries after failures. Server/network calculation time still applies; the app cannot display a replacement road route before the response arrives.

Phone feedback: after the immediate-rerouting change, the user confirmed this function works and requested moving to the next function. This confirms their rerouting check; it does not replace acceptance of the full arrival-to-charging journey.

## Pick a destination charger on the map

New Trip now offers **Choose charger on map** beneath End Location. The full-screen picker loads local and provider chargers, uses distinct pin colours, fits the map to all loaded stations and shows the selected station's name, provider and address. Simulated and stale provider information is labelled. A pin tap previews a station; **Use as destination** explicitly confirms it. Cancel and Android Back preserve the previous destination.

The picker stays within the current form, preserving vehicle choice, start mode and battery sliders. Planning uses the selected charger's exact coordinates instead of geocoding its name, and retains its name in the route preview/saved waypoint. Editing the end text clears the map selection and restores normal address lookup. Partial catalog failures retain the other source with a retry warning; results arriving after unmount or an account change are ignored. Selecting a destination does not reserve a charger or start charging.

Validation: all 110 mobile tests passed, including map preview/confirmation, cancel, coordinate routing, form preservation, manual editing and catalog failures. Phone acceptance of the new picker is pending.
