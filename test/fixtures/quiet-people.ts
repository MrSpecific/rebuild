/**
 * People ask the player things now and then (src/engine/talk-back.ts), and strangers turn out to have
 * families (src/engine/kin.ts) and scores to settle (src/engine/scores.ts), all of which change the numbered replies. Which of them do depends on
 * their random ids, so it's off unless a test turns it on.
 */
import { KIN } from "../../src/engine/kin";
import { SCORES } from "../../src/engine/scores";
import { TALK_BACK } from "../../src/engine/talk-back";

TALK_BACK.curious = 0;
KIN.chance = KIN.minor = 0;
SCORES.odds = 0;
