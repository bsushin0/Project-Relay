# Relay mobile

Starting frameworks for the Android and iPhone versions of Relay. They hold the data models, the
service interface a backend will fill in, and stub screens from the design proposal. They are not
working apps yet, and they were not compiled when they were written.

- `android/`: Kotlin and Jetpack Compose. Open the folder in Android Studio and let it add the Gradle wrapper and sync.
- `ios/`: SwiftUI. Install [XcodeGen](https://github.com/yonaskolb/XcodeGen), run `xcodegen generate` in `ios/`, then open `Relay.xcodeproj`.

Read [docs/mobile-proposal.md](../docs/mobile-proposal.md) first. It covers what the apps need, the
choices still open, the work involved and a first budget.
