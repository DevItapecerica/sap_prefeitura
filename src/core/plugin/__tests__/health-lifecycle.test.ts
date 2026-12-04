import test from "node:test";
import assert from "node:assert/strict";
import Fastify from "fastify";
import healthRoutes from "../health.js";
import { metricsRegistry } from "../../observability/metrics.js";

test("readiness runs periodically, metrics only collect cached state and close stops the timer", async (t) => {
  t.mock.timers.enable({ apis: ["setInterval"] });
  let calls = 0,
    fail = false;
  const app = Fastify();
  await app.register(healthRoutes, {
    periodic: true,
    checks: [
      {
        name: "dependency",
        check: async () => {
          calls++;
          if (fail) throw new Error("private detail");
        },
      },
    ],
  });
  await app.ready();
  assert.equal((await app.inject("/ready")).statusCode, 200);
  const initial = calls;
  const text = await metricsRegistry.metrics();
  assert.match(text, /app_ready\{[^}]*\} 1/);
  await metricsRegistry.metrics();
  assert.equal(calls, initial);
  fail = true;
  t.mock.timers.tick(30_000);
  // /ready shares the scheduled check and never starts duplicate work.
  const response = await app.inject("/ready");
  assert.equal(response.statusCode, 503);
  assert.equal(response.body.includes("private detail"), false);
  await app.close();
  const stopped = calls;
  t.mock.timers.tick(30_000);
  await Promise.resolve();
  assert.equal(calls, stopped);
  assert.match(await metricsRegistry.metrics(), /app_ready\{[^}]*\} 0/);
});
