# NPC working lives

Occupational backgrounds live in `src/engine/npc-backgrounds.ts`; the expanded set is in `npc-working-lives.ts`. Each profile supplies compatible introductions, training histories, memories, ambitions, worries, and work questions. Selection uses the NPC's stable ID. Catalog job titles take precedence over aliases, so a shore medic with a sailor keyword remains a medic.

The expanded profiles cover water carriers, chimney sweeps, scribes, couriers, lamplighters, gardeners, booksellers, rat catchers, gravediggers, mappers, foragers, charcoal burners, trappers, barbers, clerks, and salvagers. They attach to existing NPC populations; no new spawns or global startup scans are needed.

A recollection keeps an event and its follow-up questions together. Only the event selected into that NPC's saved biography can contribute questions. Those questions appear only after that listener has heard the memory through the normal rapport-gated conversation. Another player must hear it separately. Reloading preserves both the biography and each listener's conversation progress. Custom and authored histories retain the existing preservation rules.

`WORK_MOMENTS` adds an occupational response to actual local weather. It replaces one generic moment question instead of enlarging the conversation menu. These replies discuss how the conditions affect the work; they do not claim an unrecorded delivery, accident, harvest, or encounter happened.

When adding content:

- Keep alternative introductions compatible. Don't give one person mutually exclusive employers, family histories, or qualifications.
- Write memories and their answers as complete sentences. A follow-up must be answerable from the selected memory, with no reference to a different variant.
- Treat biographical anecdotes as character history, not live world reports. Directions, dangers, supplies, and encounters still need evidence from the existing world systems.
- Use condition predicates for weather and setting. Being near a chimney does not establish a fire, and a porch does not establish a person sitting on it.
- Use the existing personal-topic system for branching opinions and player-choice callbacks. Work recollections provide lighter, stable follow-up questions.

Regression coverage is in `test/npc-working-lives.test.ts`, alongside the existing conversation, scene, and occupational-consistency suites.
