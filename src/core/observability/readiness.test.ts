import test from "node:test";
import assert from "node:assert/strict";
import { ReadinessMonitor } from "./readiness.js";

test("readiness caches, shares checks, expires and recovers", async () => {
  let time = 0,
    calls = 0,
    fail = false;
  const monitor = new ReadinessMonitor(
    [
      {
        name: "dependency",
        check: async () => {
          calls++;
          if (fail) throw new Error("private details");
        },
      },
    ],
    10,
    30,
    60,
    () => time,
  );
  assert.equal(monitor.isReady(), false);
  assert.deepEqual(await Promise.all([monitor.refresh(), monitor.refresh()]), [
    true,
    true,
  ]);
  assert.equal(calls, 1);
  await monitor.refresh();
  assert.equal(calls, 1);
  time = 61;
  assert.equal(monitor.isReady(), false);
  fail = true;
  assert.equal(await monitor.refresh(), false);
  fail = false;
  time = 92;
  assert.equal(await monitor.refresh(), true);
});

test("a timed out operation never accumulates parallel work or restores readiness late", async () => {
  let calls = 0;
  let finish!: () => void;
  const monitor = new ReadinessMonitor(
    [
      {
        name: "stalled",
        check: () => {
          calls++;
          return new Promise<void>((resolve) => {
            finish = resolve;
          });
        },
      },
    ],
    5,
    0,
  );
  assert.equal(await monitor.refresh(), false);
  assert.equal(await monitor.refresh(), false);
  assert.equal(calls, 1);
  finish();
  await Promise.resolve();
  assert.equal(monitor.isReady(), false);
});
