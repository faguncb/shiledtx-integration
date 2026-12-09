"use client";

import { shieldTxApiUrl } from "../../config";
import { useDesk } from "../desk";
import { Step } from "./Step";

export function ConnectStep() {
  const { authenticated, busy, run, shield, poll } = useDesk();
  const { connect, disconnect, connected, canConnect, renewReadSession } = shield;

  return (
    <Step
      n="2"
      title="Connect ShieldTX"
      why="The hosted window verifies both logins and saves the link. Connect, disconnect, and session renewal start from a click so the browser can open that window."
    >
      <div className="row">
        <button
          className="primary"
          disabled={busy}
          onClick={() => {
            if (!authenticated) {
              void run(async () => {
                throw new Error("Sign in before connecting ShieldTX.");
              }, "");
              return;
            }
            if (connected) {
              void run(
                disconnect,
                "Disconnected. New setup and new trades are blocked. Accepted trades can still be closed.",
              );
              return;
            }
            // Open during the click. The login address is loaded into this window after config returns.
            const popup = window.open("about:blank", "shieldtx-connect", "popup,width=520,height=740");
            void run(async () => {
              try {
                if (!popup) throw new Error("Allow the ShieldTX popup and try again");
                await connect(popup);
              } catch (error) {
                if (popup && !popup.closed) popup.close();
                throw error;
              }
            }, "Connected. ShieldTX is creating policies, recipient sets, and empty trading wallets.");
          }}
        >
          {connected ? "Disconnect ShieldTX" : "Connect ShieldTX"}
        </button>
        {poll.sessionExpired && (
          <button
            disabled={!connected || busy}
            onClick={() =>
              void run(async () => {
                const value = await renewReadSession();
                poll.setBalance(value);
                poll.setBalanceError("");
                poll.setSessionExpired(false);
              }, "Balance reads resumed.")
            }
          >
            Refresh ShieldTX session
          </button>
        )}
      </div>
      {!authenticated && <p className="hint">Sign in first. The coordinator needs your Privy user id.</p>}
      {authenticated && !connected && !canConnect && (
        <p className="hint">Connect opens the ShieldTX window and asks {shieldTxApiUrl} for the login address.</p>
      )}
      {poll.sessionExpired && (
        <p className="hint">The balance session expired. Balance polling stays on this page; renewal opens the ShieldTX window.</p>
      )}
    </Step>
  );
}
