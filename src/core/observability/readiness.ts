export type ReadinessCheck = {
  name: string;
  check: () => Promise<unknown>;
};

/** Timed out operations are reused until settled, never launched again in parallel. */
export class ReadinessMonitor {
  private inFlight?: Promise<boolean>;
  private operations = new Map<string, Promise<unknown>>();
  private completedAt: number | undefined;
  private healthy = false;

  constructor(
    private readonly checks: ReadinessCheck[],
    private readonly timeoutMs = 2_000,
    private readonly cacheMs = 30_000,
    private readonly maxAgeMs = 60_000,
    private readonly now = () => Date.now(),
  ) {}

  isReady(): boolean {
    return (
      this.healthy &&
      this.completedAt !== undefined &&
      this.now() - this.completedAt <= this.maxAgeMs
    );
  }

  refresh(force = false): Promise<boolean> {
    if (this.inFlight) return this.inFlight;
    if (
      !force &&
      this.completedAt !== undefined &&
      this.now() - this.completedAt < this.cacheMs
    ) {
      return Promise.resolve(this.isReady());
    }
    this.inFlight = this.run().finally(() => {
      this.inFlight = undefined;
    });
    return this.inFlight;
  }

  private async run(): Promise<boolean> {
    const results = await Promise.all(
      this.checks.map(async ({ name, check }) => {
        let operation = this.operations.get(name);
        if (!operation) {
          operation = Promise.resolve().then(check);
          this.operations.set(name, operation);
          void operation.then(
            () => this.operations.delete(name),
            () => this.operations.delete(name),
          );
        }
        let timer: ReturnType<typeof setTimeout> | undefined;
        try {
          await Promise.race([
            operation,
            new Promise<never>((_, reject) => {
              timer = setTimeout(
                () => reject(new Error("Readiness timeout")),
                this.timeoutMs,
              );
            }),
          ]);
          return true;
        } catch {
          return false;
        } finally {
          clearTimeout(timer);
        }
      }),
    );
    this.healthy = results.every(Boolean);
    this.completedAt = this.now();
    return this.healthy;
  }
}
