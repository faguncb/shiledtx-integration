"use client";

import { usePrivy, useWallets } from "@privy-io/react-auth";
import { useShieldTx } from "@avail-project/shieldtx-sdk/react";
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { privyAppId, shieldTxApiUrl } from "../config";
import { useAccountPolling } from "../shieldtx/useAccountPolling";

/**
 * One place that owns the Privy session, the ShieldTX hook, and the five-second polls.
 * Steps read this with useDesk() so each file can stay focused on a single guide step.
 *
 * Default setup is ShieldTX-managed: the coordinator creates the policy, recipient sets,
 * and empty wallets during connect(). This page never sends policy rules.
 */
export function DeskProvider({ children }: { children: ReactNode }) {
  const { ready, authenticated, login, logout, user, getAccessToken, connectWallet } = usePrivy();
  const { wallets, ready: walletsReady } = useWallets();
  const shield = useShieldTx({
    apiUrl: shieldTxApiUrl,
    getAccessToken,
    userId: user?.id,
    appId: privyAppId,
  });
  const poll = useAccountPolling(shield.client, shield.connected);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const signedInUser = useRef(user?.id);
  signedInUser.current = user?.id;

  useEffect(() => {
    setBusy(false);
    setNotice("");
  }, [user?.id]);

  /**
   * Popup actions (connect, open, session renewal) must start on the click,
   * before any await. setState is synchronous, so calling the action next
   * still counts as the user's click.
   */
  async function run(action: () => Promise<unknown>, success: string) {
    const userId = signedInUser.current;
    setBusy(true);
    setNotice("");
    try {
      await action();
      if (signedInUser.current !== userId) return;
      setNotice(success);
      await poll.reload();
    } catch (error) {
      if (signedInUser.current !== userId) return;
      setNotice(error instanceof Error ? error.message : "The request failed");
    } finally {
      if (signedInUser.current === userId) setBusy(false);
    }
  }

  const value = {
    ready,
    authenticated,
    login,
    logout,
    connectWallet,
    wallets,
    walletsReady,
    userId: user?.id,
    busy,
    notice,
    run,
    shield,
    poll,
  };

  return <DeskContext.Provider value={value}>{children}</DeskContext.Provider>;
}

type Desk = {
  ready: boolean;
  authenticated: boolean;
  login: () => void;
  logout: () => void;
  connectWallet: () => void;
  wallets: ReturnType<typeof useWallets>["wallets"];
  walletsReady: boolean;
  userId: string | undefined;
  busy: boolean;
  notice: string;
  run: (action: () => Promise<unknown>, success: string) => Promise<void>;
  shield: ReturnType<typeof useShieldTx>;
  poll: ReturnType<typeof useAccountPolling>;
};

const DeskContext = createContext<Desk | null>(null);

export function useDesk(): Desk {
  const desk = useContext(DeskContext);
  if (!desk) throw new Error("Steps must render inside DeskProvider");
  return desk;
}
