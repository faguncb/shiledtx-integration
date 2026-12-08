"use client";

import { useEffect, useRef } from "react";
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
      why="Close exits the position or cancels a funded trade that is still waiting for entry. Reshield returns USDC to the shielded balance. Watch the balance in the header until it is spendable."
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
                        {trade.stage === "open" ? "Close position" : "Cancel and return"}
                      </button>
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
