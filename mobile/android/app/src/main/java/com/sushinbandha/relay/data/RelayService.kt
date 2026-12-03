package com.sushinbandha.relay.data

import com.sushinbandha.relay.model.Incident
import com.sushinbandha.relay.model.Move
import com.sushinbandha.relay.model.Point
import com.sushinbandha.relay.model.Responder
import kotlinx.coroutines.flow.Flow

/**
 * The seam between the app and whatever backend is picked (see docs/mobile-proposal.md).
 * The web app today syncs windows on one computer; phones need a server in the middle.
 */
interface RelayService {
    /** Joins an event with the code the dispatcher hands out, and returns who you are on the roster. */
    suspend fun join(eventCode: String, responderId: String): Responder

    /** Calls assigned to this responder, updated live. */
    fun calls(responderId: String): Flow<List<Incident>>

    suspend fun respond(incidentId: String, responderId: String, move: Move)

    /** Sent only while on duty. Positions are in the venue's own meters, not GPS, once mapped. */
    suspend fun reportPosition(responderId: String, at: Point)

    suspend fun setOnDuty(responderId: String, onDuty: Boolean)
}

/** Placeholder until a backend exists. Keeps the screens buildable and previewable. */
class FakeRelayService : RelayService {
    override suspend fun join(eventCode: String, responderId: String): Responder = TODO("Pick a backend first")
    override fun calls(responderId: String): Flow<List<Incident>> = TODO("Pick a backend first")
    override suspend fun respond(incidentId: String, responderId: String, move: Move) = TODO("Pick a backend first")
    override suspend fun reportPosition(responderId: String, at: Point) = TODO("Pick a backend first")
    override suspend fun setOnDuty(responderId: String, onDuty: Boolean) = TODO("Pick a backend first")
}
