import test from "node:test";
import assert from "node:assert/strict";

import { BalanceWatcher, describeDelta, summarize } from "../src/watcher.ts";

const ONE_ETH = 10n ** 18n;
const ADDRESS = "0x1111111111111111111111111111111111111111";

test("first sample sets the baseline", () => {
  const watcher = new BalanceWatcher(ADDRESS);
  assert.equal(watcher.observe(ONE_ETH, 1000), null);
  assert.equal(watcher.balance, ONE_ETH);
  assert.deepEqual(watcher.history, []);
});

test("unchanged balance is not a delta", () => {
  const watcher = new BalanceWatcher(ADDRESS);
  watcher.observe(ONE_ETH, 1000);
  assert.equal(watcher.observe(ONE_ETH, 2000), null);
  assert.equal(watcher.history.length, 0);
});

test("increase and decrease are recorded", () => {
  const watcher = new BalanceWatcher(ADDRESS);
  watcher.observe(ONE_ETH, 1000);
  const up = watcher.observe(ONE_ETH * 2n, 2000);
  assert.equal(up?.change, ONE_ETH);
  const down = watcher.observe(ONE_ETH / 2n, 3000);
  assert.equal(down?.change, -(ONE_ETH + ONE_ETH / 2n));
  assert.equal(watcher.history.length, 2);
});

test("describeDelta signs the change", () => {
  const grown = { at: 0, previous: ONE_ETH, current: ONE_ETH + ONE_ETH / 2n, change: ONE_ETH / 2n };
  assert.equal(describeDelta(grown), "+0.5 ETH -> 1.5");
  const drained = { at: 0, previous: ONE_ETH, current: 0n, change: -ONE_ETH };
  assert.equal(describeDelta(drained), "-1 ETH -> 0");
});

test("summarize counts both directions", () => {
  const history = [
    { at: 1, previous: 0n, current: ONE_ETH, change: ONE_ETH },
    { at: 2, previous: ONE_ETH, current: ONE_ETH / 4n, change: -(ONE_ETH * 3n) / 4n },
  ];
  const tally = summarize(history);
  assert.equal(tally.increases, 1);
  assert.equal(tally.decreases, 1);
  assert.equal(tally.net, ONE_ETH / 4n);
});

test("reset clears state", () => {
  const watcher = new BalanceWatcher(ADDRESS);
  watcher.observe(ONE_ETH, 1);
  watcher.observe(0n, 2);
  watcher.reset();
  assert.equal(watcher.balance, null);
  assert.deepEqual(watcher.history, []);
});
