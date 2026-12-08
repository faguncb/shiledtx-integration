/** @type {import('next').NextConfig} */
export default {
  agentRules: false,
  transpilePackages: ["@shieldtx/sdk"],
  webpack(config) {
    // Privy imports optional Solana and Farcaster connectors. This integration
    // deposits and trades on Arbitrum, so those packages are left unloaded.
    for (const name of [
      "@farcaster/mini-app-solana",
      "@solana-program/memo",
      "@solana-program/system",
      "@solana-program/token",
    ]) {
      config.resolve.alias[name] = false;
    }
    return config;
  },
};
