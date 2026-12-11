# ShieldTX partner integration

This app adds shielded trading to an existing Privy login. A user signs in with your Privy app, approves a ShieldTX link in a hosted window, then deposits and trades from this page.

The browser calls the ShieldTX coordinator through `@avail-project/shieldtx-sdk` with that user's current Privy access token. Your Privy app secret and authorization private keys stay on your own infrastructure. This UI does not send policy rules, wallet owners, or recipient overrides. The coordinator creates those during connect. The `appId` passed to `useShieldTx` must be the app ID configured on the coordinator.

## Before you run it

Register these with ShieldTX:

1. Your public Privy app ID.
2. Your ES256 token-verification public key.
3. Every frontend origin, including the scheme and port. Origins must use HTTPS. Plain `http://localhost` is accepted only on test networks. For this dev server that is `http://localhost:3000`. `http://127.0.0.1:3000` is a different origin, so add it too if you open the app that way.

You also need:

- Node.js 22 or newer
- The coordinator URL supplied for your integration
- A Privy app your users already sign in with

If Privy restricts allowed domains, add `http://localhost:3000` under Configuration → App settings → Domains.

For a development app, enable Privy test accounts under User management → Authentication → Advanced. Use that app for partner login, and a separate ShieldTX test account in the hosted window.

## Execute the project

From the repository root:

1. Install dependencies.

   ```sh
   npm install
   ```

2. Create the local environment file.

   ```sh
   cp .env.example .env.local
   ```

3. Fill in the two public values in `.env.local`.

   ```sh
   NEXT_PUBLIC_PRIVY_APP_ID=<your Privy app ID>
   NEXT_PUBLIC_SHIELDTX_API_URL=https://<coordinator-origin>/api/shieldtx
   ```

   Use the coordinator URL from your integration. A trailing `/api/shieldtx` is accepted. The app strips that suffix, then the client adds it back on every request.

4. Start the dev server.

   ```sh
   npm run dev
   ```

5. Open [http://localhost:3000](http://localhost:3000).

If either environment variable is missing, the page shows the setup instructions and does not load Privy.

Other commands:

| Command | What it does |
| --- | --- |
| `npm test` | Checks the wallet-ready rule, the coordinator URL, and stable retry ids |
| `npm run typecheck` | Typechecks the app and the ShieldTX client |
| `npm run build` | Production build |
| `npm start` | Serves the production build on `http://localhost:3000` |

`npm start` is only for a build you already produced with `npm run build`. Day-to-day work uses `npm run dev`.

## Use the app, step by step

Work through the cards on the page in order. The header shows the network and the spendable USDC balance. Account and balance reads refresh every five seconds and do not open the ShieldTX window. `client.stream()` is available on the client when you want live trade events instead of the account poll.

### 1. Sign in with your Privy app

Click **Sign in** and complete your existing Privy login. Every later coordinator call asks `getAccessToken()` again, so a refreshed token is sent automatically.

Signing out of this app leaves the saved ShieldTX link in place. It does not disconnect ShieldTX.

### 2. Connect ShieldTX

Click **Connect ShieldTX**. That click calls `connect()` directly. The SDK opens the ShieldTX window. Do not open a window yourself, and do not call the setup route. The hook does both.

In that window the user signs up or logs in, then approves linking their ShieldTX account to your app. ShieldTX checks both access tokens, checks wallet ownership, and saves the connection. The window also starts the session used for balance reads, then closes.

After the window closes, the hook starts setup on its own. The coordinator creates the policy, recipient sets, and empty trading wallets. That setup moves no funds. The hook keeps the setup request id, so a retry does not create a second batch.

The login address comes from `GET /config`. The coordinator in `.env.local` has to be running before that address exists. If the browser blocks the window, allow popups for this site.

**Disconnect ShieldTX** stops new setup, wallet replenishment, new trades, and balance reads. Those calls return `CONNECTION_REVOKED`. Accepted trades continue, and close, trade changes, and reshield stay available.

If a balance read returns `READ_SESSION_REQUIRED`, the page shows **Refresh ShieldTX session**. Click it to open the approval window again, then balance polling resumes.

### 3. Wait for wallets

Leave the page open. It rechecks until all of these are true:

- The ShieldTX account is linked
- Setup has finished (`setupReady`)
- One position wallet is `available` with `revocationState: "active"`
- One relay wallet is `available` with `revocationState: "active"`

An open needs both wallets. Prewarming needs no second approval.

### 4. Deposit USDC

Enter a USDC amount as a decimal string with at most six decimal places, such as `10` or `10.50`. Choose the funding wallet, then click **Deposit**.

The client switches to the chain from the coordinator (Arbitrum, or Arbitrum Sepolia on testnet), approves USDC if needed, and sends the vault deposit. A confirmed transaction is not spendable yet. Wait until **Spendable USDC** in the header updates.

Deposit and open are refused unless `client.config()` reports `executionEnabled: true`. The coordinator then returns `EXECUTION_DISABLED`. Connection and wallet setup still work.

### 5. Open a trade

Fill in the market, direction, margin, and leverage. A limit price makes the entry rest until it fills. Leave it empty for a market entry. Cross margin is optional. Take-profit and stop-loss prices are optional. Amounts and prices are decimal strings.

**Funding required** is only an estimate. It includes margin plus headroom and it does not submit the order.

Click **Approve and open**. That calls `client.open(order)` from the click. The ShieldTX window shows the order and the user signs the funding intent. The page then follows the trade stage. An accepted open is not the same as a filled trade.

If the open response is lost, click **Retry the same order**. The retry calls `client.order(clientOrderId)` before submitting again and reuses the same order id. Click **Discard and edit** before changing the order, because a different order needs a new id.

### 6. Change, close, and reshield

On an open position you can move or cancel take-profit and stop-loss, or change leverage, with **Apply**. Those calls use `client.action` and do not open the ShieldTX window. On a resting limit entry, **Update entry** can change the price, the size, or both until any of it fills. Size must be at least 11 USD. If the exchange returns `TPSL_NOT_RESIZED`, set the size back so it matches the attached take-profit and stop-loss.

**Close position** closes the full position. **Cancel resting entry** or **Cancel and return** cancels a limit that is still resting, or a funded trade still waiting for entry. Each trade keeps one close id, and a retry of that close reuses it.

Click **Reshield** when the return to the shielded balance needs to be requested or resumed. Watch `reshieldStage` in the table and **Spendable USDC** in the header until the returned funds are spendable.

### 7. Withdraw to a wallet

Click **Unshield** from that button. The ShieldTX window signs the withdrawal. Funds become claimable on Arbitrum after the next proven batch.

Click **Show withdrawals** to approve a read token, then the page lists each withdrawal as queued, proved, claimable, or claimed. **Claim** sends a claimable withdrawal from the vault to its recipient. `READ_TOKEN_REJECTED` means that token expired. Show withdrawals asks for a new one.

## Where each step lives

Read the source in this order.

| File | Role |
| --- | --- |
| `src/providers.tsx` | Privy provider. ShieldTX login stays in its own window. |
| `src/config.ts` | Reads the two public environment variables. |
| `src/flow/desk.tsx` | Connects Privy, `useShieldTx()`, and the polls. |
| `src/shieldtx/useAccountPolling.ts` | Account and balance reads every five seconds. |
| `src/shieldtx/guide.ts` | Wallet-ready rule and stable retry ids. |
| `src/flow/steps/SignInStep.tsx` | Step 1 |
| `src/flow/steps/ConnectStep.tsx` | Step 2 |
| `src/flow/steps/SetupStep.tsx` | Step 3 |
| `src/flow/steps/DepositStep.tsx` | Step 4 |
| `src/flow/steps/OpenStep.tsx` | Step 5 |
| `src/flow/steps/PositionsStep.tsx` | Step 6. Close, reshield, and trade changes |
| `src/flow/steps/WithdrawStep.tsx` | Step 7. Unshield, history, and claim |
| `@avail-project/shieldtx-sdk` | Published ShieldTX client, version 0.1.0. Signing happens in the hosted window. |

Raise that package version and reinstall when a new SDK release is required. The package is compiled, so Next does not need `transpilePackages` for it.

## Test the full trading path

On a trading-enabled test coordinator:

1. Fund the configured testnet wallet.
2. Connect and wait until both wallets are active.
3. Confirm the balance line updates on its own.
4. Deposit, wait for spendable USDC, open, close, then reshield.
5. Confirm the returned balance before you finish.
6. Try session refresh, connect again, and disconnect.
