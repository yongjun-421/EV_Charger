# Simulated OCPI charger QR scanning

Open the centre QR tab in EVCharger. Scan a generated label, or choose **Enter charger code**, paste its complete code and tap **Open charger**. The scanned-charger screen opens the existing connector, prices, vehicle and Start charging controls. A connector-specific label selects that exact connector. Scanning never starts a session or confirms a payment.

## Test labels

Open `C:/EV_Charger/output/ocpi-qr-labels/index.html` on the computer, then scan a label with the phone. There are 12 labels: one for each of three locations and one for each of nine connectors. The arrival CCS2 image is `C:/EV_Charger/output/ocpi-qr-labels/MY-SIM-DEMO-ARRIVAL-Arrival-CCS-1.png`.

Manual test code:

```
FYP-OCPI:MY:SIM:DEMO-ARRIVAL:Arrival-CCS:1
```

This should open Charger C, select Arrival-CCS / 1, and show its CCS2 availability and prices. Select a saved vehicle and explicitly press Start charging to test the existing simulated session flow. Laravel, Expo and the configured local simulator must be available; provider refresh failures keep starting blocked.

Labels for a whole location omit the final EVSE UID and connector ID, allowing the normal connector choice. Regenerate the labels offline after changing the fixture:

```
node tools/generate-ocpi-qr-labels.cjs
```

The generator reads the backend's simulator catalog and uses the project's installed QR/PNG dependencies. It encodes no login credentials or OCPI tokens.

## Scope and behavior

- `FYP-OCPI:<country>:<party>:<location>[:<evse UID>:<connector ID>]` is a custom FYP application label, not a universal OCPI QR specification. It resolves only simulated CPO catalog locations. Different providers' identical external location names remain distinct.
- Existing local charger numbers and legacy HTTP(S) labels ending in a numeric local charger ID resolve to the local activation screen. The old fixed `CHARGER -> 12` shortcut and automatic seven-character submission were removed.
- Lookup uses the fixed authenticated `/api/mobile/charging/resolve-code` endpoint. Scanned URLs are never visited. Unsupported, missing, hidden and removed locations/connectors are rejected. Guests and admin tokens cannot resolve member charger codes.
- An occupied scanned connector stays selected with Start charging blocked. A connector removed during refresh cannot silently become a different connector. The user may explicitly select another connector.
- A failed scan pauses the camera until Scan again or manual entry. The camera also pauses while entering a code, looking it up, viewing another screen or backgrounding the app. Duplicate scans are suppressed; account/focus changes abort pending lookups and ignore late results.

## Validation and phone acceptance

The backend integration suite passed 110 tests / 998 assertions. The mobile suite passed 130 tests, and the final Android development bundle exported successfully. Generated QR pixels were visually inspected; physical camera decoding and the complete phone flow still need acceptance. Test unknown codes, the occupied DEMO-HUB Bay-2 label, manual entry, returning from a charger and provider outages as well as the available arrival CCS2 label. Confirm that selecting a vehicle and pressing Start charging remain explicit actions.
