import { coordinatorRoot } from "./shieldtx/guide";

/** Your existing Privy app. ShieldTX links this app id to each consenting user. */
export const privyAppId = process.env.NEXT_PUBLIC_PRIVY_APP_ID?.trim() ?? "";

/** Coordinator origin. The client adds /api/shieldtx itself. */
export const shieldTxApiUrl = coordinatorRoot(process.env.NEXT_PUBLIC_SHIELDTX_API_URL ?? "");

export const isConfigured = privyAppId.length > 0 && shieldTxApiUrl.length > 0;
