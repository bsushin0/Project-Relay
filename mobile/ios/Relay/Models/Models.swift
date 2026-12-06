import Foundation

// Mirrors lib/types.ts in the web app, so the phone and the console speak the same shapes.

struct Point: Codable, Hashable { var x: Double; var y: Double }

enum ResponderStatus: String, Codable { case available, assigned, onBreak = "break", off }

struct Responder: Codable, Identifiable, Hashable {
    var id: String
    var name: String
    var dept: String
    var quals: [String]
    var status: ResponderStatus
    var pos: Point
    var post: String
    var radio: Bool
    var callsign: String?
}

enum AssignState: String, Codable { case notified, accepted, onScene = "on scene", declined, cleared }

struct Assignment: Codable, Hashable {
    var responderId: String
    var need: String
    var meters: Int
    var seconds: Int
    var state: AssignState
    var notifiedAt: Double
    var acceptedAt: Double?
    var onSceneAt: Double?
    var endedAt: Double?
}

struct Incident: Codable, Identifiable, Hashable {
    var id: String
    var typeLabel: String
    var priority: Int
    var at: Point
    var place: String
    var note: String
    var createdAt: Double
    var status: String
    var assigned: [Assignment]
}

/// What a responder can do to a call from the phone. Same moves as the web app's "respond" action.
enum Move: String, Codable { case accept, decline, onScene, clear }
