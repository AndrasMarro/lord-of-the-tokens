declare module "claude-code" {
  export interface EngineInterface {
    env: { get(name: string): Promise<string | undefined> };
    process: { run(cmd: string[], opts?: { timeoutMs?: number }): Promise<{ exitCode: number; stdout: string; stderr?: string }> };
    ui: {
      status(text: string | undefined): void;
      toast(text: string): void;
    };
    command: { register(cmd: { name: string; description: string }): Promise<void> };
    clock: { every(ms: number, fn: () => void): void };
  }

  export type OnHandler = {
    (
      event: "session.start",
      handler: (engine: EngineInterface, e: unknown, next: (e: unknown) => Promise<unknown>) => Promise<unknown>,
    ): void;
    (
      event: "command.run",
      filter: { command: string },
      handler: (engine: EngineInterface) => Promise<{ text: string }>,
    ): void;
  };

  export type Register = (on: OnHandler) => void;
}
