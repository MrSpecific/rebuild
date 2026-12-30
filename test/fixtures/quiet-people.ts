/**
 * People ask the player things now and then (src/engine/talk-back.ts), which changes the numbered replies.
 * Which of them do depends on their random ids, so it's off unless a test turns it on.
 */
import { TALK_BACK } from "../../src/engine/talk-back";

TALK_BACK.curious = 0;
