# Radios and actual channel activity

Open the radio panel from the command line's radio button. Select an accessible set, power it on, choose a channel and transmitter power, then listen or transmit. Radios in a worn bag are accessible; packed radios in unworn containers are not.

Incoming calls, including scratchy signals and NPC traffic, break sneaking when they reach a powered, correctly tuned radio. `wear headset` keeps reception private; carrying a headset in your pack does not. Headsets use the ears slot, so hats and helmets can stay on. Find them among electronics or buy them from scavenger traders. Transmitting still reveals concealment. Muting browser sound only changes playback volume; it does not silence the character's radio.

The panel is drawn as a radio: a display (channel, frequency, range, battery, signal meter, the last words heard, and a dial with a tall mark on each channel where somebody was heard), a channel knob, a talk button and a light. Each model has its own casing (`LOOKS` in `public/radio-controls.js`, colours in `public/radio.css`); a model that isn't listed takes its band's. FRS/GMRS, CB and weather channels show their real frequencies, ham sets a memory number.

Tune with the knob (drag round it, wheel or arrow keys), −/+, a tap on the dial, or by typing over the channel digits (Enter confirms, Escape cancels). The light, meter and RX/TX marks follow what the server reports: green for a call that arrived on this set's channel, with its received strength, red for a transmission of your own. Receive-only sets hide transmitter controls. Settings reflect server acknowledgements, and repeated taps cannot queue duplicate commands. Draft messages survive status updates and failed sends, and clear only after a successful transmission. Reconnects require fresh server status before controls become active.

Sounds are made in the browser from filtered static (`public/radio-sound.js`): clicks, a burst when it's switched on, a squelch when a call arrives, also while the panel is closed. The speaker button mutes them, remembered per browser. There are no ambient sounds.

Switching, tuning, listening and transmitting have brief, state-aware narration. An unpowered set stays silent, repeated settings do not narrate a new action, and a drained transmitter falls quiet. Listening recalls real received traffic rather than inventing voices; these descriptions add no automatic chatter.

## Range and elevation

Open-country range is `1.25 × rangePerWattKm × sqrt(powerW)`: a 25% increase for existing and new sets, at either power setting, with unchanged battery costs. The panel and status text report this boosted base range.

Endpoint ground elevations come from the offline terrain cache described in [ELEVATIONS.md](ELEVATIONS.md). Relative high ground improves reception in either direction; being on a plateau does not earn a bonus solely for its altitude above sea level. Occupied upper floors and observation decks give a separate benefit. Ground elevation and structure height are distinct, so mountain summits are not counted twice and a tower lobby does not receive its roof's advantage.

The elevation multiplier is `min(2.5, 1 + 0.45 × sqrt(ground difference / 100 m) + 0.25 × sqrt(max occupied structure height / 10 m))`. Underground endpoints receive no height bonus. Trees, hills, mountains, walls, surrounding buildings and severe weather still reduce effective range. This is a bounded gameplay approximation using the two endpoints, not a terrain-profile line-of-sight simulation; intervening ridgelines, repeaters and ionospheric propagation are not modeled.

Live delivery, scanning, NPC traffic and friend radio checks use the same link calculation. Host routing uses an optimistic version without receiver weather, then the receiving area applies its actual weather. There is no separate distance cutoff that can discard an otherwise receivable elevated signal.

## Scanning

`radio scan` checks actual transmissions from the last ten **real minutes**, across the selected radio's band. Results include channel, speaker, received words, signal strength, clarity and original transmission time. The scan itself does not spend transmission charge or change channels.

The panel animates one complete sweep, stepping every 80 ms from the next channel and wrapping through all channels back to the starting channel. Once both the sweep and server results finish, it sends a single tune command for the first channel with real activity in that order. Empty or failed scans leave the starting channel unchanged. The readout confirms the landing channel when tuning is acknowledged. No tune commands are sent for intermediate animation steps. Reduced-motion preferences suppress cycling numbers while preserving scan and tuning behavior. Disconnecting, changing sets, powering off, or sending another command cancels automatic tuning; late results cannot resume a cancelled sweep. A 12-second timeout releases the controls if no result arrives. Results remain labeled as recent activity, not a guarantee that someone is still transmitting. Text-command scans simply return results for manual tuning.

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
