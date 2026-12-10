"use client";

import { DeskProvider, useDesk } from "./desk";
import { ConnectStep } from "./steps/ConnectStep";
import { DepositStep } from "./steps/DepositStep";
import { OpenStep } from "./steps/OpenStep";
import { PositionsStep } from "./steps/PositionsStep";
import { SetupStep } from "./steps/SetupStep";
import { SignInStep } from "./steps/SignInStep";
import { WithdrawStep } from "./steps/WithdrawStep";

export function TradingDesk() {
  return (
    <DeskProvider>
      <Desk />
    </DeskProvider>
  );
}

function Desk() {
  const { poll, shield, notice } = useDesk();
  const network = poll.config ? (poll.config.isTestnet ? "Testnet" : "Mainnet") : "Not loaded";
  const banner = notice || shield.error || poll.statusError;

  return (
    <main className="page">
      <header className="top">
        <div>
          <p className="eyebrow">ShieldTX partner integration</p>
          <h1>Shielded trading, one step at a time</h1>
        </div>
        <dl className="metrics">
          <div>
            <dt>Network</dt>
            <dd>{network}</dd>
          </div>
          <div>
            <dt>Spendable USDC</dt>
            <dd>{poll.balance ?? "—"}</dd>
          </div>
        </dl>
      </header>
      {banner && (
        <p className="banner" role="status">
          {banner}
        </p>
      )}
      {poll.balanceError && !poll.sessionExpired && <p className="hint standalone">{poll.balanceError}</p>}
      <ol className="steps">
        <SignInStep />
        <ConnectStep />
        <SetupStep />
        <DepositStep />
        <OpenStep />
        <PositionsStep />
        <WithdrawStep />
      </ol>
    </main>
  );
}
