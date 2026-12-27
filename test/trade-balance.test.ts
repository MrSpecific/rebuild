import { describe, expect, it } from "vitest";
// @ts-expect-error browser module
import { tradeBalance } from "../public/trade-balance.js";

function view(buy = 30, sell = 12, have = 50, npcCanCoverNet = true) {
  return { personal: true, buyCount: buy ? 1 : 0, sellCount: sell ? 1 : 0, money: [
    { id: "usd", name: "dollars", symbol: "$", buy: `$${buy}`, sell: `$${sell}`, have: `$${have}`,
      amounts: { buy, sell, have, npcCanCoverNet, npcCanCoverSales: npcCanCoverNet } },
    { id: "scrap", name: "scrap", buy: "6 scrap", sell: "2 scrap", have: "3 scrap",
      amounts: { buy: 6, sell: 2, have: 3, npcCanCoverNet: true, npcCanCoverSales: false } },
  ] };
}

describe("trade balance while choosing items", () => {
  it("shows purchases, offers, the difference owed, and remaining money before checkout", () => {
    expect(tradeBalance(view(), "", "")).toMatchObject({ buying: "$30", offering: "$12", balance: "You pay $18", detail: "After trade: $32 in your wallet.", warning: "" });
  });
  it("distinguishes receiving money and a genuinely even exchange", () => {
    expect(tradeBalance(view(10, 25), "usd", "usd")).toMatchObject({ balance: "You receive $15", detail: "After trade: $65 in your wallet." });
    expect(tradeBalance(view(12, 12, 0), "usd", "usd")).toMatchObject({ balance: "Even trade · no payment needed", warning: "" });
  });
  it("identifies which side cannot fund the trade", () => {
    expect(tradeBalance(view(30, 12, 5), "usd", "usd").warning).toBe("You need $13 more.");
    expect(tradeBalance(view(0, 12, 5, false), "usd", "usd").warning).toContain("They can't cover");
  });
  it("compares in another currency without subtracting unlike currencies", () => {
    expect(tradeBalance(view(), "", "", false, "scrap")).toMatchObject({ balance: "You pay 4 scrap", warning: "You need 1 scrap more." });
    expect(tradeBalance(view(), "usd", "scrap")).toMatchObject({ balance: "Pay $30 · receive 2 scrap", detail: "Different currencies are paid separately." });
    expect(tradeBalance(view(), "usd", "scrap").warning).toContain("They can't cover");
  });
  it("doesn't promise an exact balance while edits or mixed payments remain unsettled", () => {
    const updating = tradeBalance(view(), "usd", "usd", true);
    expect(updating.balance).toBe("Updating balance…"); expect(updating.buying).toBe("Updating…");
    expect(tradeBalance(view(), "auto", "usd").balance).toContain("currencies may be combined");
  });
});
