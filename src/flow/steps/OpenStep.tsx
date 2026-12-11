"use client";

import type { Order } from "@avail-project/shieldtx-sdk";
import { useEffect, useState } from "react";
import { tradingWalletsReady } from "../../shieldtx/guide";
import { useDesk } from "../desk";
import { Step } from "./Step";

const PAIRS = ["ETH-USD", "BTC-USD", "HYPE-USD"];

type Draft = Omit<Order, "clientOrderId">;

const emptyDraft: Draft = {
  pair: "ETH-USD",
  direction: "long",
  marginUsdc: "5",
  leverage: 2,
};

export function OpenStep() {
  const { busy, userId, run, shield, poll } = useDesk();
  const [draft, setDraft] = useState<Draft>(emptyDraft);
  const [pending, setPending] = useState<Order | null>(null);
  const [estimate, setEstimate] = useState("—");
  const client = shield.client;
  const walletsReady = tradingWalletsReady(poll.account?.wallets ?? []);
  const executionKnownOff = poll.config !== null && poll.config.executionEnabled !== true;
  const shown = pending ?? draft;

  useEffect(() => {
    setPending(null);
    setDraft(emptyDraft);
  }, [userId]);

  useEffect(() => {
    if (!client) return;
    let cancelled = false;
    void client
      .estimate({ ...shown, clientOrderId: crypto.randomUUID() })
      .then((value) => {
        if (!cancelled) setEstimate(value);
      })
      .catch(() => {
        if (!cancelled) setEstimate("—");
      });
    return () => {
      cancelled = true;
    };
  }, [client, shown]);

  function update(patch: Partial<Draft>) {
    if (pending) return;
    setDraft({ ...draft, ...patch });
  }

  async function submit() {
    if (!client || !shield.connected) {
      throw new Error("Connect ShieldTX before opening a trade.");
    }
    if (!walletsReady) {
      throw new Error("Wait until step 3 shows an active position wallet and an active relay wallet.");
    }
    const order = pending ?? { ...draft, clientOrderId: crypto.randomUUID() };
    setPending(order);
    // A lost response is looked up before a second signature. The same order object is reused.
    if (pending) {
      const existing = await client.order(order.clientOrderId);
      if (existing) {
        setPending(null);
        return;
      }
    }
    await client.open(order);
    setPending(null);
  }

  return (
    <Step
      n="5"
      title="Open a trade"
      why="Estimate only calculates funding headroom. Open runs from this click: the ShieldTX window signs the funding intent. Leave the limit price empty for a market entry. Reuse the same order id if you retry."
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void run(submit, pending ? "Retried the same order." : "Order accepted. Follow its stage in the next step.");
        }}
      >
        <div className="grid">
          <label>
            Market
            <select value={shown.pair} disabled={pending !== null} onChange={(event) => update({ pair: event.target.value })}>
              {PAIRS.map((pair) => (
                <option key={pair}>{pair}</option>
              ))}
            </select>
          </label>
          <label>
            Direction
            <select
              value={shown.direction}
              disabled={pending !== null}
              onChange={(event) => update({ direction: event.target.value as Draft["direction"] })}
            >
              <option value="long">Long</option>
              <option value="short">Short</option>
            </select>
          </label>
          <label>
            Margin (USDC)
            <input
              value={shown.marginUsdc}
              disabled={pending !== null}
              inputMode="decimal"
              onChange={(event) => update({ marginUsdc: event.target.value })}
              required
            />
          </label>
          <label>
            Leverage
            <input
              type="number"
              min={1}
              max={100}
              value={shown.leverage}
              disabled={pending !== null}
              onChange={(event) => update({ leverage: Number(event.target.value) })}
              required
            />
          </label>
          <label>
            Margin mode
            <select
              value={shown.isCross ? "cross" : "isolated"}
              disabled={pending !== null}
              onChange={(event) => update({ isCross: event.target.value === "cross" ? true : undefined })}
            >
              <option value="isolated">Isolated</option>
              <option value="cross">Cross</option>
            </select>
          </label>
          <label>
            Limit price
            <input
              value={shown.limitPx ?? ""}
              disabled={pending !== null}
              inputMode="decimal"
              placeholder="Empty = market"
              onChange={(event) => update({ limitPx: event.target.value || undefined })}
            />
          </label>
          <label>
            Take-profit
            <input
              value={shown.tpPx ?? ""}
              disabled={pending !== null}
              inputMode="decimal"
              placeholder="Optional"
              onChange={(event) => update({ tpPx: event.target.value || undefined })}
            />
          </label>
          <label>
            Stop-loss
            <input
              value={shown.slPx ?? ""}
              disabled={pending !== null}
              inputMode="decimal"
              placeholder="Optional"
              onChange={(event) => update({ slPx: event.target.value || undefined })}
            />
          </label>
        </div>
        <p className="hint">Funding required: {estimate} USDC. That includes margin plus headroom, and it does not submit the trade.</p>
        {pending && <p className="hint">Retry id {pending.clientOrderId}. Edit the order only after you discard this attempt.</p>}
        <div className="row">
          <button className="primary" type="submit" disabled={busy}>
            {pending ? "Retry the same order" : "Approve and open"}
          </button>
          {pending && (
            <button type="button" disabled={busy} onClick={() => setPending(null)}>
              Discard and edit
            </button>
          )}
        </div>
      </form>
      {!shield.connected && <p className="hint">Connect ShieldTX before opening a trade.</p>}
      {shield.connected && !walletsReady && (
        <p className="hint">Step 3 still needs an active position wallet and an active relay wallet.</p>
      )}
      {shield.connected && walletsReady && executionKnownOff && (
        <p className="hint">This coordinator reports executionEnabled false. Open is refused with EXECUTION_DISABLED until trading is enabled.</p>
      )}
    </Step>
  );
}
