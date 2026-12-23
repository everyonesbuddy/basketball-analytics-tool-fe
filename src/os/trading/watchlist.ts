import os, { errorText } from "../api";
import type { Settings } from "./types";

export interface WatchCheck {
  label: string;
  ok: boolean;
  detail: string;
}

export interface AddResult {
  ok: boolean;
  message: string;
  checks: WatchCheck[];
}

/**
 * Add a symbol to your watchlist. With an account size, the server checks it
 * against the size (price, volume, affordable options, how our setups did)
 * and says why if it doesn't fit. Without one, it goes straight on your list.
 */
export async function addToWatchlist(symbol: string, kind: "stock" | "crypto", s: Settings): Promise<AddResult> {
  try {
    if (s.accountSize) {
      const r = await os.post("/trading/watchlist", { symbol, kind });
      return { ok: true, message: `${r.data.symbol} added.`, checks: r.data.checks || [] };
    }
    const body = kind === "crypto" ? { crypto: [...s.crypto, symbol] } : { stocks: [...s.stocks, symbol] };
    await os.patch("/trading/settings", body);
    return { ok: true, message: `${symbol} added.`, checks: [] };
  } catch (err) {
    const data = (err as { response?: { data?: { checks?: WatchCheck[] } } })?.response?.data;
    return { ok: false, message: errorText(err, "Couldn't add it."), checks: data?.checks || [] };
  }
}

/** Remove one of your own symbols (the account size's list stays). */
export async function removeFromWatchlist(symbol: string): Promise<string | null> {
  try {
    await os.delete(`/trading/watchlist/${encodeURIComponent(symbol)}`);
    return null;
  } catch (err) {
    return errorText(err, "Couldn't remove it.");
  }
}
