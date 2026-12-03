import SwiftUI

// Screen stubs from the design proposal. Layout only; no data wiring yet.

struct RootView: View {
    @Environment(ResponderSession.self) private var session
    @State private var joined = false

    var body: some View {
        NavigationStack {
            if joined { DutyView() } else { JoinView { _ in joined = true } }
        }
    }
}

/// 1. Join: type or scan the event code from the dispatcher, then pick yourself on the roster.
struct JoinView: View {
    var onJoin: (String) -> Void
    @State private var code = ""

    var body: some View {
        Form {
            Section("Join an event") {
                TextField("Event code", text: $code).textInputAutocapitalization(.characters)
                Button("Join") { onJoin(code) }.disabled(code.isEmpty)
            }
        }
        .navigationTitle("Relay")
    }
}

/// 2. Duty: on or off duty, current post, and the waiting state.
struct DutyView: View {
    @Environment(ResponderSession.self) private var session

    var body: some View {
        @Bindable var s = session
        List {
            Toggle("On duty", isOn: $s.onDuty)
            if session.calls.isEmpty {
                Text(session.onDuty ? "No calls right now. A new call rings and vibrates." : "You won't get calls while off duty.")
                    .foregroundStyle(.secondary)
            }
            ForEach(session.calls) { CallCard(incident: $0) }
        }
        .navigationTitle(session.me?.name ?? "Responder")
    }
}

/// 3. Call card: what, where, why you, and the one next action. Mirrors the web responder view.
struct CallCard: View {
    let incident: Incident
    @Environment(ResponderSession.self) private var session

    var mine: Assignment? { incident.assigned.first { $0.responderId == session.me?.id } }

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("P\(incident.priority) · \(incident.id)").font(.caption).foregroundStyle(.secondary)
            Text(incident.typeLabel).font(.title2.bold())
            Text(incident.place + (incident.note.isEmpty ? "" : " · \(incident.note)"))
            if let a = mine { Text("You're needed as: \(a.need)").font(.subheadline) }
            // 4. A venue map with your position and the call goes here (MapCanvas).
            HStack {
                switch mine?.state {
                case .notified:
                    Button("Accept") {}.buttonStyle(.borderedProminent)
                    Button("Can't take it") {}.buttonStyle(.bordered)
                case .accepted: Button("I'm on scene") {}.buttonStyle(.borderedProminent)
                case .onScene: Button("I'm clear") {}.buttonStyle(.bordered)
                default: EmptyView()
                }
            }
        }
        .padding(.vertical, 6)
    }
}
