import assert from "node:assert/strict";
import test from "node:test";
import { coordinatorRoot, stableId, tradingWalletsReady } from "../src/shieldtx/guide.ts";

test("coordinator root accepts the partner prefix from the guide", () => {
  assert.equal(coordinatorRoot("https://coordinator.example/api/shieldtx"), "https://coordinator.example");
  assert.equal(coordinatorRoot("https://coordinator.example/api/shieldtx/"), "https://coordinator.example");
  assert.equal(coordinatorRoot("https://coordinator.example"), "https://coordinator.example");
});

test("trading waits for an active position wallet and an active relay wallet", () => {
  const position = { relay: false, status: "available", revocationState: "active" };
  const relay = { relay: true, status: "available", revocationState: "active" };
  assert.equal(tradingWalletsReady([position]), false);
  assert.equal(tradingWalletsReady([position, { ...relay, revocationState: "revoked" }]), false);
  assert.equal(tradingWalletsReady([position, relay]), true);
});

test("a retry reuses the first id for the same key", () => {
  const store = new Map<string, string>();
  const first = stableId(store, "trade-1");
  assert.equal(stableId(store, "trade-1"), first);
  assert.notEqual(stableId(store, "trade-2"), first);
});
