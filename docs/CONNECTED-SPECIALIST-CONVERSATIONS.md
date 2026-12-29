# Connected specialist conversations

Four existing NPC types now have two linked, authored conversation threads each:

| Specialist | First conversation | Connected follow-up | Practical outcome |
| --- | --- | --- | --- |
| Salvage mechanic | Finding the real fault before starting | Deciding when a repair is finished | Quote and repair carried, worn equipment |
| Itinerant tailor | Listening to the person wearing the clothes | Choosing whether a patch should show | Quote and mend worn clothing or armor |
| Caravan cook | Planning around ingredients that actually exist | Portion sizes and saving food for later | Prepare a meal from the player's ingredients |
| Radio tinker | Checking a quiet set without guessing | Making the first radio call useful | Recharge a carried radio or powered light |

The follow-up opening recalls the player's actual response. Asking to see a quote leads to a different opening from choosing to do a repair personally, postpone cooking, or check a radio channel first. Each specialist has authored transitions as well as main replies: disagreement, accepting a difference, stopping an argument, apologizing, resuming, and finishing a subject retain the person's voice. None relies on an accent substitution or a repeated catchphrase.

These stories replace unstarted generic personal anecdotes for these four templates. Existing generic conversations in saved relationships remain resumable. The new threads do not replace existing biography, private information boundaries, live activity conversations, or encounter memories. Only a small number of personal topics is offered in the normal menu, and continuation topics unlock through their referenced response.

## Useful outcomes

A practical option appears only after the relevant response and only when the NPC can currently perform that work on something the player carries. Selecting it opens the ordinary service menu, followed by a quote and payment choice. Discussion does not spend money, create ingredients, or promise free work. Existing prices, inventory ownership, clothing restrictions, combat checks, and quote revalidation apply.

Successful service completion saves the latest receipt for that service on the NPC/player relationship. Each receipt has a monotonically increasing count and the actual item or prepared food's display name. The conversation records its baseline count when the player requests options; older work, even in the same clock tick, cannot fulfill the new conversation.

Returning after completed work produces a specific acknowledgment: the mechanic refers to what was repaired, the cook to the food prepared, and the tinker to what was recharged. That acknowledgment grants no extra reward. Once acknowledged, the completed topic leaves the normal menu. Canceling a quote, losing the item, lacking ingredients, or failing payment never creates a success receipt. A different player or another NPC with the same name does not inherit the interaction.

Receipts and threads survive ordinary entity persistence and travel. Storage is bounded to one latest receipt per supported service, plus the existing personal-thread state. No background model call is required.

## Authoring

`PersonalTopic.voice` supplies optional connective lines. `PersonalTopic.practical` names a follow-up path and stable response ID, a supported service, the offer text, and a callback containing `{item}`. The optional `after` field supplies the acknowledgment's closing reply. `personalStory()` passes these fields through to the engine. `validatePersonalTopics()` checks their references and includes the specialist catalog by default.

`test/connected-specialists.test.ts` exercises the complete paths through conversation choices, service selection, quotes, payment, return conversations, alternative responses, stale selections, relationship boundaries, and persistence. Existing service, personal-dialog, authored-story, and world tests continue to apply.
