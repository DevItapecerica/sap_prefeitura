import test from "node:test";
import assert from "node:assert/strict";
import { Sequelize } from "sequelize";
import { instrumentQueries } from "./instrument-queries.js";
import { metricsRegistry } from "../../../core/observability/metrics.js";

test("query instrumentation preserves this, arguments, result and failure without recording SQL", async (t) => {
  const db = new Sequelize("mariadb://user:pass@localhost/test", {
    logging: false,
  });
  const failure = new Error("synthetic SQL failure");
  const transaction = { logging: false as const };
  const result = [{ id: 1 }];
  t.mock.method(
    db,
    "query",
    async function (this: Sequelize, sql: string, options: unknown) {
      assert.equal(this, db);
      assert.equal(options, transaction);
      if (sql === "failure") throw failure;
      return result;
    },
  );
  instrumentQueries(db);
  assert.equal(await db.query("sensitive query", transaction), result);
  await assert.rejects(
    db.query("failure", transaction),
    (error) => error === failure,
  );
  const metrics = await metricsRegistry.metrics();
  assert.match(
    metrics,
    /sap_dependency_operations_total\{[^}]*dependency="database",result="success"[^}]*\} 1/,
  );
  assert.match(
    metrics,
    /sap_dependency_operations_total\{[^}]*dependency="database",result="error"[^}]*\} 1/,
  );
  assert.equal(metrics.includes("sensitive query"), false);
  await db.close();
});
