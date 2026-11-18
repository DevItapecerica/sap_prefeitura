import { FastifyPluginAsync } from "fastify";
import {
  ReadinessMonitor,
  type ReadinessCheck,
} from "../observability/readiness.js";
import { setReadinessProvider } from "../observability/metrics.js";
export type { ReadinessCheck } from "../observability/readiness.js";

type HealthOptions = {
  checks: ReadinessCheck[];
  periodic?: boolean;
  timeoutMs?: number;
};
const healthRoutes: FastifyPluginAsync<HealthOptions> = async (
  fastify,
  options,
) => {
  const monitor = new ReadinessMonitor(options.checks, options.timeoutMs);
  setReadinessProvider(() => monitor.isReady());
  let timer: ReturnType<typeof setInterval> | undefined;
  fastify.addHook("onReady", async () => {
    if (options.periodic) {
      void monitor.refresh(true);
      timer = setInterval(() => {
        void monitor.refresh(true);
      }, 30_000);
      timer.unref();
    }
  });
  fastify.addHook("onClose", async () => {
    clearInterval(timer);
    setReadinessProvider(undefined);
  });
  fastify.get("/health", async () => ({ status: "ok" }));
  fastify.get("/ready", async (_request, reply) => {
    const ready = await monitor.refresh();
    return reply
      .code(ready ? 200 : 503)
      .send({ status: ready ? "ready" : "not_ready" });
  });
};
export default healthRoutes;
