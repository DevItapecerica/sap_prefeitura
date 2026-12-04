import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { Sequelize, DataTypes } from "sequelize";
import { configurePermissionsTestEnvironment } from "./permissions-test-target.js";
import { instrumentQueries } from "../src/infra/database/sequelize/instrument-queries.js";
import {
  metricsRegistry,
  setReadinessProvider,
} from "../src/core/observability/metrics.js";
import { ReadinessMonitor } from "../src/core/observability/readiness.js";

// Requires explicit loopback *_permissions_test target and opt-in; never reads .env.
configurePermissionsTestEnvironment();
const database = new Sequelize(process.env.DATABASE_URL!, { logging: false });
instrumentQueries(database);
const tableName = `observability_${randomUUID().replaceAll("-", "")}`;
const model = database.define(
  "OperationalProbe",
  { id: { type: DataTypes.INTEGER, primaryKey: true } },
  { tableName, timestamps: false },
);
const monitor = new ReadinessMonitor(
  [{ name: "database", check: () => database.authenticate() }],
  2_000,
  0,
);
setReadinessProvider(() => monitor.isReady());
let created = false;
try {
  assert.equal(await monitor.refresh(), true);
  await model.sync();
  created = true;
  const sentinel = new Error("synthetic rollback");
  await assert.rejects(
    database.transaction(async (transaction) => {
      await model.create({ id: 1 }, { transaction });
      assert.equal(await model.count({ transaction }), 1);
      throw sentinel;
    }),
    (error) => error === sentinel,
  );
  assert.equal(await model.count(), 0);
  await assert.rejects(
    database.query(`SELECT missing_synthetic_column FROM ${tableName}`),
  );
  const metrics = await metricsRegistry.metrics();
  assert.match(
    metrics,
    /sap_dependency_operations_total\{[^}]*dependency="database",result="success"[^}]*\} [1-9]/,
  );
  assert.match(
    metrics,
    /sap_dependency_operations_total\{[^}]*dependency="database",result="error"[^}]*\} [1-9]/,
  );
  assert.equal(metrics.includes(tableName), false);
  assert.match(metrics, /app_ready\{[^}]*\} 1/);
  await model.drop();
  created = false;
  await database.close();
  assert.equal(await monitor.refresh(), false);
  assert.match(await metricsRegistry.metrics(), /app_ready\{[^}]*\} 0/);
  console.log(
    "PASS MariaDB: query success/error metrics, rollback, readiness and safe labels",
  );
} catch (error) {
  console.error(
    `OBSERVABILITY_TEST_FAILED: ${error instanceof Error ? error.name : "UnknownError"}`,
  );
  process.exitCode = 1;
} finally {
  if (created) await model.drop();
  await database.close();
  setReadinessProvider(undefined);
}
