/**
 * What's on a stall depends on who keeps it and what day it is (trader-stock.ts), and names are random. Tests about
 * buying, selling and stealing want the thing to be there, so here everybody has four of everything they could sell.
 * test/trader-stock.test.ts turns it back on.
 */
import { DEFAULT_CONFIG } from "../../src/engine/config";

DEFAULT_CONFIG.trade.evenStock = true;
