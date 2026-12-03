package com.sushinbandha.relay.model

import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable

// Mirrors lib/types.ts in the web app, so the phone and the console speak the same shapes.

@Serializable
data class Point(val x: Double, val y: Double)

@Serializable
enum class ResponderStatus { available, assigned, @SerialName("break") onBreak, off }

@Serializable
data class Responder(
    val id: String,
    val name: String,
    val dept: String,
    val quals: List<String>,
    val status: ResponderStatus,
    val pos: Point,
    val post: String,
    val radio: Boolean,
    val callsign: String? = null,
)

@Serializable
enum class AssignState { notified, accepted, @SerialName("on scene") onScene, declined, cleared }

@Serializable
data class Assignment(
    val responderId: String,
    val need: String,
    val meters: Int,
    val seconds: Int,
    val state: AssignState,
    val notifiedAt: Long,
    val acceptedAt: Long? = null,
    val onSceneAt: Long? = null,
    val endedAt: Long? = null,
)

@Serializable
data class Incident(
    val id: String,
    val typeLabel: String,
    val priority: Int,
    val at: Point,
    val place: String,
    val note: String,
    val createdAt: Long,
    val status: String,
    val assigned: List<Assignment>,
)

/** What a responder can do to a call from the phone. Same moves as the web app's "respond" action. */
enum class Move { accept, decline, onScene, clear }
