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
- Use the existing personal-topic system for branching opinions. Work recollections also offer a small response menu: listen, ask how to help now, or dismiss the story. The last response is stored per listener, survives reloads, and can prompt one later callback. Replaying a consumed or mismatched response cannot earn trust or repeat a penalty. Hostility blocks personal disclosures and response acceptance.

Home, family, present occupation, training history, and current activity are distinct questions. Explicit `Backstory.origin` and `Backstory.family` answers are optional; do not derive birthplace from the NPC's current `mind.home`. A friendly NPC without an origin can identify their current base, using a real area name, while keeping their earlier home private. Missing family facts produce an on-topic privacy response. Authored character menus and secrets remain intact when answering these questions. Clear semantic questions take precedence over fuzzy menu matching; offered questions can still be selected exactly.

An offer to help opens the existing supply-request system, without creating a promise until the player accepts one. Runtime requests check the NPC's held inventory, equivalent supplies, empty containers, and ready food. They skip supplies already available, and can decline help when stocked. Everyday request wording expresses intended uses, not invented damaged possessions, completed jobs, or supplies recently consumed. Actual delivery uses the existing deal system and its relationship rewards.

For conversation review, run `node --import tsx scripts/conversation-playtest.ts`. It prints complete friendly, wary, hostile, and authored-character conversations, using the same command handler as the game. It does not contact a server or modify a saved world.

Regression coverage is in `test/npc-working-lives.test.ts` and `test/conversation-coherence.test.ts`, alongside the existing conversation, scene, and occupational-consistency suites.
