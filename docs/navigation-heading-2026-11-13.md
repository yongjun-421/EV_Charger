# Direction arrow and facing guidance

Both the trip route and charger map now use a blue navigation arrow on a white circle when direction is available. The native map marker is flat and rotated in map coordinates, so manually rotating the map does not change its geographic heading. The PNG assets have 1x, 2x and 3x densities and can be regenerated with `tools/render-navigation-arrow.ps1`.

The arrow uses the phone's true-north compass while stationary. While moving at 1.5 m/s or faster, a GPS course no older than five seconds and with position accuracy of 50 metres or better takes priority. Unknown or poorly calibrated headings fall back to the position dot rather than pointing falsely north. This measures the phone's orientation, not a person's body independently of the phone.

While stationary during navigation, a relative direction hint identifies whether the upcoming route heads left, right or behind the phone. Planned road maneuvers remain relative to the route's approach direction; rotating the phone does not invert left and right road instructions. Automatic rerouting continues to handle actual deviations.

The compass watcher checks existing foreground permission, pauses on blur/background, ignores late callbacks and removes delayed subscriptions after leaving. Compass updates are throttled and small changes ignored. Expired GPS course yields back to the compass, including when movement callbacks stop.

Validation: all 105 mobile tests passed. Coverage includes compass versus GPS precedence, north wraparound, invalid calibration, stale GPS, relative orientation, cleanup and preserving road maneuvers. Physical-phone checks remain: rotate the phone while stationary, rotate the map, then navigate and confirm the arrow follows travel direction. Sensor accuracy depends on the device and environment.

API reference: https://docs.expo.dev/versions/latest/sdk/location/#locationwatchheadingasynccallback-errorhandler
