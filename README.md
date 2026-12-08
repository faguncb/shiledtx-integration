# ShieldTX partner integration

This app adds shielded trading to an existing Privy login. Users sign in here, approve a ShieldTX link in a hosted window, then deposit and trade from this UI.

The frontend calls the ShieldTX coordinator with the user's current Privy access token. Your Privy app secret and authorization private keys stay on your own infrastructure.

## File map

Read the app in this order. Each step file is one part of the partner flow.

| File | What it does |
| --- | --- |
| `src/providers.tsx` | Your Privy provider. ShieldTX has its own login window. |
| `src/config.ts` | The two public environment variables. |
| `src/shieldtx/guide.ts` | Wallet-ready rule and stable retry ids. |
| `src/flow/desk.tsx` | Connects Privy, `useShieldTx()`, and the polls. |
| `src/shieldtx/useAccountPolling.ts` | Account and balance reads every five seconds. |
| `src/flow/steps/SignInStep.tsx` | Step 1. Your Privy login. |
| `src/flow/steps/ConnectStep.tsx` | Step 2. Connect, disconnect, and session renewal. |
| `src/flow/steps/SetupStep.tsx` | Step 3. Wait until wallets are active. |
| `src/flow/steps/DepositStep.tsx` | Step 4. USDC deposit from the user's funding wallet. |
| `src/flow/steps/OpenStep.tsx` | Step 5. Estimate, then open with a stable order id. |
| `src/flow/steps/PositionsStep.tsx` | Step 6. Close and reshield. |
| `vendor/shieldtx-sdk` | The ShieldTX client. It signs inside the hosted window. |

`vendor/shieldtx-sdk` is the partner client (`useShieldTx`, account, balance, deposit, and trading calls). Leave it unchanged unless you are upgrading the client on purpose.

## What you register with ShieldTX

- Your public Privy app ID.
- Your ES256 token-verification public key.
- Every frontend origin, including `http://localhost:3000` while developing.

ShieldTX links each consenting user by your app ID and their Privy user ID. Policies, recipient sets, and empty trading wallets are created by the coordinator during connect. This UI does not send policy rules.

## Run

Use Node.js 22 or newer.

```sh
npm install
cp .env.example .env.local
```

Set both values in `.env.local`:

```sh
NEXT_PUBLIC_PRIVY_APP_ID=<your Privy app ID>
NEXT_PUBLIC_SHIELDTX_API_URL=https://<coordinator-origin>/api/shieldtx
```

Use the coordinator URL from your integration. A trailing `/api/shieldtx` is removed before the client adds it back, so either form works.

```sh
npm run dev
```

Open `http://localhost:3000`. If Privy restricts domains, add that exact origin in the Privy dashboard.

## The six steps

1. **Sign in** with your Privy app. Each coordinator request asks `getAccessToken()` again.
2. **Connect ShieldTX** from the button click. The user logs into ShieldTX and approves the link. The window then closes.
3. **Wait for wallets.** Connect starts setup automatically: policies, recipient sets, and empty wallets. Prewarming moves no funds. The page is ready when `setupReady` is true and one position wallet plus one relay wallet are `available` with `revocationState: "active"`.
4. **Deposit** USDC from the user's funding wallet. Wait until the header shows spendable USDC. A confirmed vault transaction is not spendable until the balance poll updates.
5. **Open** a trade. `estimate` only calculates funding headroom. `open` shows the order in the ShieldTX window, where the user signs the funding intent. Keep the same order id if you retry.
6. **Close**, then **reshield** if the return needs another request. Follow `reshieldStage` and the spendable balance.

Disconnect blocks new setup, wallet replenishment, and new opens. Trades already accepted can still be closed, and reshield stays available. Signing out of your app does not remove the saved link.

If a balance read returns `READ_SESSION_REQUIRED`, use **Refresh ShieldTX session**. That button opens the approval window. Ordinary balance polling does not.

## Retry rule

A lost open is looked up with `GET /orders/{clientOrderId}` before it is signed again. The retry sends the same order id. Discard the attempt before editing the order, because a changed order needs a new id. Close uses one stable close id per trade.

## Check the logic

```sh
npm test
npm run typecheck
```

## Try it on a test coordinator

- Enable Privy test accounts for your development app.
- Sign in with that app, and use a separate ShieldTX test account in the hosted window.
- Connect, and wait until both wallets are active. The balance line should start updating on its own.
- Refresh the read session, connect again, and disconnect.
- On a trading-enabled test network: fund the test wallet, then deposit, wait for spendable USDC, open, close, and reshield. Confirm the returned balance before you finish.
