/** Small wholesale orders between actual shops. Prices are dollar totals for each lot. */
import { TEMPLATES } from "../engine/content";
import { QUESTS, type QuestDef, type TradeTerms } from "../engine/quests";

const orders: { id: string; title: string; giver: string; trade: TradeTerms; destination: string; offer: string; complete: string }[] = [
  { id: "trade_rope_for_forge", title: "Rope for the Forge", giver: "who_emmett_loomis",
    trade: { from: "gorge_troutdale_store", to: "who_bea_lindahl", toName: "Bea Lindahl", at: "wa_fort_walla_walla", template: "rope", count: 3, buy: 9, sell: 24 }, destination: "Fort Walla Walla",
    offer: 'Emmett pats three coils beneath the counter. "Bea needs rope for the forge hoist. Nine dollars for the lot here; she has twenty-four set aside at Fort Walla Walla. The difference is yours for getting it there. Your money, your cargo."',
    complete: 'Bea checks the strands, then sets the coils beside the hoist. "That saves me another trip. Here is what we agreed."' },
  { id: "trade_nails_downriver", title: "Nails Downriver", giver: "who_bea_lindahl",
    trade: { from: "wa_fort_walla_walla", to: "who_emmett_loomis", toName: "Emmett Loomis", at: "gorge_troutdale_store", template: "nails", count: 6, buy: 6, sell: 18 }, destination: "the Troutdale general store",
    offer: 'Bea shakes six packets of nails into a tray. "Loomis is patching shelves again. Six dollars here, eighteen at his Troutdale counter. He gave me the order; I cannot leave the forge to carry it."',
    complete: 'Emmett sets one packet beside a leaning shelf. "Been waiting for those. Eighteen, as promised."' },
  { id: "trade_lamps_for_bunks", title: "Light for the Bunks", giver: "who_casimir_bright",
    trade: { from: "pdx_x_w_10th_johnson", to: "who_vic_amato", toName: "Vic Amato", at: "or_pendleton_underground", template: "lamp_oil", count: 3, buy: 9, sell: 27 }, destination: "the Pendleton Underground",
    offer: 'Casimir lowers his auction voice. "A proper order, this one. Vic needs three bottles of lamp oil for the Underground bunks in Pendleton. Nine to buy them here, twenty-seven when he takes delivery. No applause required."',
    complete: 'Vic holds a bottle against his lantern. "Clear enough. These will keep the stair lit." He counts out the agreed payment.' },
  { id: "trade_wicks_for_market", title: "Wicks for the Market", giver: "who_vic_amato",
    trade: { from: "or_pendleton_underground", to: "who_casimir_bright", toName: "Casimir Bright", at: "pdx_x_w_10th_johnson", template: "lamp_wick", count: 4, buy: 4, sell: 16 }, destination: "Casimir's stall at Jamison Square in Portland",
    offer: 'Vic unwraps four lamp wicks. "Casimir sold all his, then sold the lamps without checking. He has sixteen dollars waiting at Jamison Square. Four dollars buys these. If you are heading to Portland, there is your margin."',
    complete: 'Casimir tucks the wicks beneath his lamps. "An embarrassing shortage, now quietly resolved. Sixteen dollars. We need never discuss it again."' },
  { id: "trade_wine_to_portland", title: "A Small Vintage", giver: "who_paul_devereux",
    trade: { from: "wa_ww_vineyards", to: "who_casimir_bright", toName: "Casimir Bright", at: "pdx_x_w_10th_johnson", template: "red_wine", count: 2, buy: 12, sell: 30 }, destination: "Casimir's stall at Jamison Square in Portland",
    offer: 'Paul sets two bottles on a crate. "Casimir ordered these for his stall at Jamison Square. Twelve dollars takes the pair; his order pays thirty. The bottles are yours once you pay. If you drink them, just do not expect him to pay for the story."',
    complete: 'Casimir examines the seals. "Unopened. A quality I prize in both wine and invoices." He pays for the pair.' },
  { id: "trade_supper_for_bunks", title: "Supper for the Bunks", giver: "who_emmett_loomis",
    trade: { from: "gorge_troutdale_store", to: "who_vic_amato", toName: "Vic Amato", at: "or_pendleton_underground", template: "canned_food", count: 3, buy: 6, sell: 18 }, destination: "the Pendleton Underground",
    offer: 'Emmett slides three tins together. "Vic is feeding late arrivals at the Pendleton bunks. Six dollars buys this lot, and he will pay eighteen. Keep the tins closed. He is buying supper, not empty containers."',
    complete: 'Vic stacks the tins above the stove. "Someone always comes in after supper. Good to have something for them." He pays the agreed eighteen dollars.' },
];

export const TRADE_MISSIONS: Record<string, QuestDef> = {};

export function registerTradeMissions(): void {
  Object.assign(TRADE_MISSIONS, Object.fromEntries(orders.map(o => [o.id, {
  id: o.id, title: o.title, giver: o.giver, trade: o.trade, offer: o.offer, complete: o.complete,
  reminder: `${o.trade.toName} is buying ${o.trade.count} × ${TEMPLATES[o.trade.template]?.name ?? o.trade.template} for $${o.trade.sell} at ${o.destination}.`,
  returnTo: `Talk to ${o.trade.toName} at ${o.destination} to sell the lot.`,
  objectives: [{ type: "collect", template: o.trade.template, count: o.trade.count, label: `Keep ${o.trade.count} × ${TEMPLATES[o.trade.template]?.name ?? o.trade.template} for ${o.trade.toName}` }],
  rewards: { xp: 35, deed: "" },
} satisfies QuestDef])));
  Object.assign(QUESTS, TRADE_MISSIONS);
  for (const def of Object.values(TRADE_MISSIONS)) {
    const attrs = TEMPLATES[def.giver]?.attrs;
    if (attrs) attrs.basics = [...new Set([...(attrs.basics as string[] | undefined) ?? [], def.trade!.template])];
  }
}
