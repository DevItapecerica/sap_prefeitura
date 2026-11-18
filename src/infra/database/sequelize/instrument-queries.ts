import type { Sequelize } from "sequelize";
import { recordDependency } from "../../../core/observability/metrics.js";

export function instrumentQueries(sequelize: Sequelize): void {
  sequelize.query = new Proxy(sequelize.query, {
    async apply(query, context, args) {
      const started = performance.now();
      try {
        const result: unknown = await Reflect.apply(query, context, args);
        recordDependency(
          "database",
          "success",
          (performance.now() - started) / 1_000,
        );
        return result;
      } catch (error) {
        recordDependency(
          "database",
          "error",
          (performance.now() - started) / 1_000,
        );
        throw error;
      }
    },
  });
}
