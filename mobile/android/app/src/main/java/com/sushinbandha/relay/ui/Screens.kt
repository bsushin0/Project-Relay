package com.sushinbandha.relay.ui

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Button
import androidx.compose.material3.Card
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.unit.dp
import com.sushinbandha.relay.model.AssignState
import com.sushinbandha.relay.model.Incident
import com.sushinbandha.relay.model.Move

// Screen stubs from the design proposal. Layout only; no data wiring yet.

/** 1. Join: type or scan the event code from the dispatcher, then pick yourself on the roster. */
@Composable
fun JoinScreen(onJoin: (code: String) -> Unit) {
    var code by remember { mutableStateOf("") }
    Column(Modifier.padding(24.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text("Join an event", style = MaterialTheme.typography.headlineSmall)
        OutlinedTextField(value = code, onValueChange = { code = it }, label = { Text("Event code") })
        Button(onClick = { onJoin(code) }, enabled = code.isNotBlank()) { Text("Join") }
    }
}

/** 2. Duty: on or off duty, current post, and the waiting state. */
@Composable
fun DutyScreen(name: String, post: String, onDuty: Boolean, onToggle: (Boolean) -> Unit) {
    Column(Modifier.padding(24.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(name, style = MaterialTheme.typography.headlineSmall)
        Text("Post: $post")
        Row { Text("On duty", Modifier.padding(end = 12.dp)); Switch(checked = onDuty, onCheckedChange = onToggle) }
        Text(if (onDuty) "No calls right now. A new call rings and vibrates." else "You won't get calls while off duty.")
    }
}

/** 3. Call card: what, where, why you, and the one next action. Mirrors the web responder view. */
@Composable
fun CallCard(incident: Incident, myState: AssignState, need: String, onMove: (Move) -> Unit) {
    Card(Modifier.fillMaxWidth().padding(16.dp)) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text("P${incident.priority} · ${incident.id}")
            Text(incident.typeLabel, style = MaterialTheme.typography.titleLarge)
            Text(incident.place + if (incident.note.isNotBlank()) " · ${incident.note}" else "")
            Text("You're needed as: $need")
            // 4. A venue map with your position and the call goes here (MapCanvas).
            when (myState) {
                AssignState.notified -> Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Button(onClick = { onMove(Move.accept) }) { Text("Accept") }
                    OutlinedButton(onClick = { onMove(Move.decline) }) { Text("Can't take it") }
                }
                AssignState.accepted -> Button(onClick = { onMove(Move.onScene) }) { Text("I'm on scene") }
                AssignState.onScene -> OutlinedButton(onClick = { onMove(Move.clear) }) { Text("I'm clear") }
                else -> Text("Done")
            }
        }
    }
}
