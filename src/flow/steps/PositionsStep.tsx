"use client";

import type { PositionAction } from "@avail-project/shieldtx-sdk";
import { useEffect, useRef, useState } from "react";
import { shortId, stableId } from "../../shieldtx/guide";
import { useDesk } from "../desk";
import { Step } from "./Step";

export function PositionsStep() {
  const { busy, userId, run, shield, poll } = useDesk();
  const closeIds = useRef(new Map<string, string>());
  const trades = poll.account?.trades ?? [];
  const client = shield.client;

  useEffect(() => {
    closeIds.current.clear();
  }, [userId]);

  return (
    <Step
      n="6"
      title="Close and reshield"
      why="Close exits the full position, a resting limit entry, or a funded trade still waiting for entry. Changes to an open trade use client.action and do not open the ShieldTX window. Reshield returns USDC to the shielded balance."
    >
      {trades.length === 0 ? (
        <p className="hint">No trades yet. Stages appear here after an open is accepted. Accepted does not mean filled.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Trade</th>
              <th>Progress</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {trades.map((trade) => {
              const canClose = trade.stage === "open" || trade.stage === "funded" || trade.stage === "entry_submitted";
              const canReshield = trade.terminalStatus === "succeeded" && trade.reshieldStage !== "relay_forwarded";
              return (
                <tr key={trade.tradeId}>
                  <td>
                    {trade.pair} · {trade.direction}
                    <small>
                      {trade.sizeUsd} USD · {trade.leverage}× · {shortId(trade.tradeId)}
                    </small>
                  </td>
                  <td>
                    {trade.reshieldStage ?? trade.stage}
                    <small>
                      {trade.terminalStatus ?? "In progress"}
                      {trade.failureReason ? ` · ${trade.failureReason}` : ""}
                    </small>
                  </td>
                  <td>
                    {canClose && (
                      <button
                        type="button"
                        disabled={!client || busy}
                        onClick={() => {
                          if (!client) return;
                          const clientOrderId = stableId(closeIds.current, trade.tradeId);
                          void run(
                            () => client.close(trade.tradeId, clientOrderId),
                            trade.stage === "open" ? "Close accepted." : "Cancel accepted. Follow the return below.",
                          );
                        }}
                      >
                        {trade.stage === "open" ? "Close position" : trade.tif ? "Cancel resting entry" : "Cancel and return"}
                      </button>
                    )}
                    {client && trade.stage === "open" && (
                      <TradeActions
                        busy={busy}
                        onSubmit={(action) =>
                          run(() => client.action(trade.tradeId, action), "Hyperliquid accepted the change.")
                        }
                      />
                    )}
                    {client && trade.stage === "entry_submitted" && trade.tif && (
                      <EntryPrice
                        busy={busy}
                        onSubmit={(change) =>
                          run(
                            () => client.action(trade.tradeId, { action: "setEntryPx", ...change }),
                            "Resting entry updated.",
                          )
                        }
                      />
                    )}
                    {canReshield && (
                      <button
                        disabled={!client || busy}
                        onClick={() => {
                          if (!client) return;
                          void run(() => client.reshield(trade.tradeId), "Return requested. The balance updates when the funds are spendable.");
                        }}
                      >
                        Reshield
                      </button>
                    )}
                    {!canClose && !canReshield && "—"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Step>
  );
}

function TradeActions({
  busy,
  onSubmit,
}: {
  busy: boolean;
  onSubmit: (action: PositionAction) => Promise<void>;
}) {
  const [kind, setKind] = useState<"setTpsl" | "batchSetTpsl" | "cancelTpsl" | "updateLeverage">("setTpsl");
  const [tpsl, setTpsl] = useState<"tp" | "sl">("tp");
  const [value, setValue] = useState("");
  const [sl, setSl] = useState("");

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const action: PositionAction =
          kind === "cancelTpsl"
            ? { action: "cancelTpsl", tpsl }
            : kind === "updateLeverage"
              ? { action: "updateLeverage", leverage: Number(value) }
              : kind === "batchSetTpsl"
                ? {
                    action: "batchSetTpsl",
                    legs: [
                      ...(value.trim() ? [{ tpsl: "tp" as const, triggerPx: value.trim() }] : []),
                      ...(sl.trim() ? [{ tpsl: "sl" as const, triggerPx: sl.trim() }] : []),
                    ],
                  }
                : { action: "setTpsl", tpsl, triggerPx: value.trim() };
        void onSubmit(action);
      }}
    >
      <select value={kind} onChange={(event) => setKind(event.target.value as typeof kind)}>
        <option value="setTpsl">Move TP or SL</option>
        <option value="batchSetTpsl">Move TP and SL</option>
        <option value="cancelTpsl">Cancel TP or SL</option>
        <option value="updateLeverage">Change leverage</option>
      </select>
      {kind !== "updateLeverage" && kind !== "batchSetTpsl" && (
        <select value={tpsl} onChange={(event) => setTpsl(event.target.value as "tp" | "sl")}>
          <option value="tp">Take-profit</option>
          <option value="sl">Stop-loss</option>
        </select>
      )}
      {kind !== "cancelTpsl" && (
        <input
          value={value}
          inputMode="decimal"
          placeholder={kind === "updateLeverage" ? "Leverage 1–100" : "Trigger price"}
          onChange={(event) => setValue(event.target.value)}
          required={kind !== "batchSetTpsl"}
        />
      )}
      {kind === "batchSetTpsl" && (
        <input value={sl} inputMode="decimal" placeholder="Stop-loss price" onChange={(event) => setSl(event.target.value)} />
      )}
      <button type="submit" disabled={busy}>
        Apply
      </button>
    </form>
  );
}

function EntryPrice({
  busy,
  onSubmit,
}: {
  busy: boolean;
  onSubmit: (change: { limitPx?: string; sizeUsd?: string }) => Promise<void>;
}) {
  const [limitPx, setLimitPx] = useState("");
  const [sizeUsd, setSizeUsd] = useState("");
  const price = limitPx.trim();
  const size = sizeUsd.trim();
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void onSubmit({
          ...(price ? { limitPx: price } : {}),
          ...(size ? { sizeUsd: size } : {}),
        });
      }}
    >
      <input
        value={limitPx}
        inputMode="decimal"
        placeholder="New limit price"
        onChange={(event) => setLimitPx(event.target.value)}
      />
      <input
        value={sizeUsd}
        inputMode="decimal"
        placeholder="New size (USD)"
        onChange={(event) => setSizeUsd(event.target.value)}
      />
      <button type="submit" disabled={busy || (!price && !size)}>
        Update entry
      </button>
      <p className="hint">Pass a price, a size, or both. Size must be at least 11 USD. If the exchange returns TPSL_NOT_RESIZED, set the size back so it matches the take-profit and stop-loss.</p>
    </form>
  );
}
