import SwiftUI

@main
struct RelayApp: App {
    @State private var session = ResponderSession(service: PlaceholderRelayService())

    var body: some Scene {
        WindowGroup {
            RootView().environment(session)
        }
    }
}
