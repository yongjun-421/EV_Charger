# EV Charger mobile application

React Native/Expo driver application with local and simulated OCPI partner charging. The source extends the inherited senior/team mobile application with roaming, final charging records, tariff/billing integration and related workflow updates.

## Included features

- Local and partner charger discovery, bookmarks, reservations and in-app navigation.
- Trip Planner with vehicle/battery input, route and supported charging estimates, and retained arrival charging details.
- Home charging progress, target completion, checkout, wallet payments and session history.
- Charging queue position/turn screens, monthly charging budget display and editing, and simulated RFID session-start controls.

The matching backend source is https://github.com/yongjun-421/evcms-web. Queue and budget features require the two included backend migrations for charging queues/budgets and missed charging turns, plus the corresponding backend routes. Apply those pending migrations to the intended configured backend installation before using these features.

## Development setup

Install the locked dependencies with `npm ci`. Copy `.env.example` to a local environment file and configure the public client settings for your installation. Start the matching Laravel backend and its prepared simulator/worker services separately.

Use an Android development build that contains the project's native modules. With the Android toolchain configured, `npx expo run:android` can generate/build the Android app. Once a compatible development build is installed, run `npx expo start --dev-client --lan` and connect the phone to that development server. The phone must also be able to reach the separate Laravel API; an Expo tunnel alone does not expose the backend.

The current project uses Expo 53 and React Native 0.79.5 as declared in `package.json`. Native module changes require a rebuilt development client.

## Verification

After installing dependencies, run the mobile logic/component regression suite with `node --test tests/*.test.cjs`. These automated checks do not replace device or real-provider acceptance testing.

## Source submission

Application code, assets, tests, dependency lock files and environment templates are included. Installed dependencies, local environment values, generated native/build directories, recovery ZIPs and temporary outputs are excluded from the current source tree.

Charging energy/battery progression and RFID cards are simulated. This source does not establish physical charger or vehicle telemetry integration. Payment integration uses the configured test environment; backend secret keys belong only in the backend configuration.
