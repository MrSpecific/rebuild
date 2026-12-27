# Radios and actual channel activity

Open the radio panel from the command line's radio button. Select an accessible set, power it on, choose a channel and transmitter power, then listen or transmit. Radios in a worn bag are accessible; packed radios in unworn containers are not.

The panel has a channel display, battery gauge, power controls, scan results and received-message history. Tapping a scan result tunes the exact selected set. Draft messages survive status updates and failed sends, and clear only after a successful transmission. Reconnects require fresh server status before controls become active.

## Scanning

`radio scan` checks actual transmissions from the last ten **real minutes**, across the selected radio's band. Results include channel, speaker, received words, signal strength, clarity and original transmission time. Scanning does not retune the radio or spend transmission charge. The panel labels results as recent activity, not a guarantee that someone is still transmitting.

Distance, terrain, buildings and weather affect reception using the same signal model as live radio. Out-of-range, expired, incompatible and self-originated transmissions are omitted. Static garbles previews. A quiet band produces an empty result rather than a fabricated station. The world retains at most 256 recent transmitter/channel entries.

`radio listen` recalls the most recent received message on the current channel, or describes listening conditions if none was heard. Weather receivers continue to provide local weather bulletins. The received-message history contains only transmissions that actually reached a powered, accessible, correctly tuned radio while its listener was awake and online.

## NPC operators

NPC operators have real radios and spend battery charge. Held faction posts and deployed groups designate an operator; losing or stealing an equipped operator's set does not generate a replacement. Civilian operators use personal channel 1. Faction operators use:

| Faction | Personal channel |
| --- | --- |
| Continuity | 2 |
| Canada | 3 |
| Workers' Council | 4 |
| Commons | 5 |
| Redoubt | 6 |
| Mexico | 7 |
| Rust Gang | 8 |
| Ash Circle | 9 |

These are game channels. Anyone with a matching radio in range can listen.

Registered NPC receivers work without a player in their room. Their area clock continues while receivers are active. Calls and acknowledgements occur on separate ticks, use matching channels and actual reception, and consume charge. Each NPC call permits one remote station to answer while everyone else can listen. NPC acknowledgements never prompt another automatic acknowledgement, and NPCs do not radio each other while standing in the same room. Rival factions do not answer each other's checks. Existing per-operator and per-area limits constrain traffic.

Distress calls come from actual injuries or hunger; trade and sentry messages name the operator's current location. Operators may broadcast recent witnessed hostile activity, contested positions or clearances. Clear reception can pass these reports to NPC memories, player maps and a receiving held post's faction intelligence. Original witness, observation time and retelling limits are preserved. Scratchy reception never transfers the hidden full report. Unchanged reports are suppressed instead of being rebroadcast on every tick.

Tests cover engine reception, scanning, NPC exchanges, Durable Object persistence and routing, and the panel's actual event handlers. A visual browser check is separate from those tests.
