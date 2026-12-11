"use client";

import { ShieldTxApiError, type Config, type ShieldTx, type Snapshot } from "@avail-project/shieldtx-sdk";
import { useCallback, useEffect, useRef, useState } from "react";

const POLL_MS = 5_000;

/**
 * Account and balance reads stay in this app. They do not open the ShieldTX window.
 * An expired balance session is reported separately so the UI can offer a click-to-renew button.
 */
export function useAccountPolling(client: ShieldTx | null, connected: boolean) {
  const [account, setAccount] = useState<Snapshot | null>(null);
  const [config, setConfig] = useState<Config | null>(null);
  const [balance, setBalance] = useState<string | null>(null);
  const [balanceError, setBalanceError] = useState("");
  const [sessionExpired, setSessionExpired] = useState(false);
  const [statusError, setStatusError] = useState("");
  const clientRef = useRef(client);
  clientRef.current = client;

  const reload = useCallback(async () => {
    const current = clientRef.current;
    if (!current) return;
    const [nextConfig, snapshot] = await Promise.all([current.config(), current.account()]);
    setConfig(nextConfig);
    setAccount(snapshot);
    setStatusError("");
  }, []);

  useEffect(() => {
    setAccount(null);
    setConfig(null);
    setStatusError("");
    if (!client) return;
    let cancelled = false;
    const poll = () =>
      void reload().catch((error: unknown) => {
        if (!cancelled) setStatusError(error instanceof Error ? error.message : "Account status is unavailable");
      });
    poll();
    const timer = setInterval(poll, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [client, reload]);

  useEffect(() => {
    setBalance(null);
    setBalanceError("");
    setSessionExpired(false);
    if (!client || !connected) return;
    let cancelled = false;
    let reading = false;
    const poll = async () => {
      if (reading) return;
      reading = true;
      try {
        const value = await client.balance();
        if (cancelled) return;
        setBalance(value);
        setBalanceError("");
        setSessionExpired(false);
      } catch (error) {
        if (cancelled) return;
        setBalance(null);
        setBalanceError(error instanceof Error ? error.message : "Balance is unavailable");
        setSessionExpired(error instanceof ShieldTxApiError && error.code === "READ_SESSION_REQUIRED");
      } finally {
        reading = false;
      }
    };
    void poll();
    const timer = setInterval(() => void poll(), POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [client, connected]);

  return {
    account,
    config,
    balance,
    setBalance,
    balanceError,
    setBalanceError,
    sessionExpired,
    setSessionExpired,
    statusError,
    reload,
  };
}
