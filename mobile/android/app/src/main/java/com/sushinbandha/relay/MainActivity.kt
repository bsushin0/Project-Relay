package com.sushinbandha.relay

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import com.sushinbandha.relay.ui.DutyScreen
import com.sushinbandha.relay.ui.JoinScreen

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                var joined by remember { mutableStateOf(false) }
                var onDuty by remember { mutableStateOf(false) }
                if (!joined) JoinScreen(onJoin = { joined = true })
                else DutyScreen(name = "Responder", post = "Not set", onDuty = onDuty, onToggle = { onDuty = it })
            }
        }
    }
}
