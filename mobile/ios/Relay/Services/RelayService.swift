import Foundation
import Observation

/// The seam between the app and whatever backend is picked (see docs/mobile-proposal.md).
protocol RelayService: Sendable {
    func join(eventCode: String, responderId: String) async throws -> Responder
    func calls(responderId: String) -> AsyncStream<[Incident]>
    func respond(incidentId: String, responderId: String, move: Move) async throws
    func reportPosition(responderId: String, at: Point) async throws
    func setOnDuty(responderId: String, onDuty: Bool) async throws
}

struct NotBuiltYet: Error {}

/// Placeholder until a backend exists. Keeps the screens buildable and previewable.
struct PlaceholderRelayService: RelayService {
    func join(eventCode: String, responderId: String) async throws -> Responder { throw NotBuiltYet() }
    func calls(responderId: String) -> AsyncStream<[Incident]> { AsyncStream { $0.finish() } }
    func respond(incidentId: String, responderId: String, move: Move) async throws { throw NotBuiltYet() }
    func reportPosition(responderId: String, at: Point) async throws { throw NotBuiltYet() }
    func setOnDuty(responderId: String, onDuty: Bool) async throws { throw NotBuiltYet() }
}

@Observable
final class ResponderSession {
    let service: RelayService
    var me: Responder?
    var onDuty = false
    var calls: [Incident] = []

    init(service: RelayService) { self.service = service }
}
