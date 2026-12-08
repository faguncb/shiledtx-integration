"use client";

import { useDesk } from "../desk";
import { Step } from "./Step";

export function SignInStep() {
  const { ready, authenticated, login, logout, userId, busy } = useDesk();

  return (
    <Step
      n="1"
      title="Sign in with your Privy app"
      why="ShieldTX keeps your existing login. Every coordinator call sends a fresh access token from this session."
    >
      <div className="row">
        <button disabled={!ready || busy} onClick={() => (authenticated ? logout() : login())}>
          {authenticated ? "Sign out of this app" : "Sign in"}
        </button>
        <p className="hint">{authenticated ? `Signed in as ${userId}` : "Waiting for a Privy user."}</p>
      </div>
      <p className="hint">Signing out leaves the saved ShieldTX link in place. Use Disconnect in the next step to block new trades.</p>
    </Step>
  );
}
