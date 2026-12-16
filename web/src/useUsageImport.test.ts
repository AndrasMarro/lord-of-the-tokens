// @vitest-environment happy-dom
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ChangeEvent } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { UsageRow } from "./parseLogs";

const mocks = vi.hoisted(() => ({
  supabase: { rpc: vi.fn() },
  loadQueue: vi.fn(),
  saveQueue: vi.fn(),
  clearQueue: vi.fn(),
  parseFiles: vi.fn(),
  writeLimits: vi.fn(),
}));

vi.mock("./supabase", () => ({ supabase: mocks.supabase }));
vi.mock("./offlineCache", async () => {
  const actual = await vi.importActual<typeof import("./offlineCache")>("./offlineCache");
  return {
    ...actual,
    loadQueue: (...args: unknown[]) => mocks.loadQueue(...args),
    saveQueue: (...args: unknown[]) => mocks.saveQueue(...args),
    clearQueue: (...args: unknown[]) => mocks.clearQueue(...args),
  };
});
vi.mock("./parseLogs", async () => {
  const actual = await vi.importActual<typeof import("./parseLogs")>("./parseLogs");
  return {
    ...actual,
    parseFiles: (...args: unknown[]) => mocks.parseFiles(...args),
  };
});
vi.mock("./limits", () => ({
  writeLimits: (...args: unknown[]) => mocks.writeLimits(...args),
}));

import { translations } from "./i18n";
import { useUsageImport } from "./useUsageImport";

function setOnline(value: boolean) {
  Object.defineProperty(navigator, "onLine", { value, configurable: true });
}

function makeCsvEvent(content: string): ChangeEvent<HTMLInputElement> {
  const file = {
    name: "usage.csv",
    text: async () => content,
  } as unknown as File;
  return { target: { files: [file], value: "usage.csv" } } as unknown as ChangeEvent<HTMLInputElement>;
}

function makeFolderEvent(names: string[]): ChangeEvent<HTMLInputElement> {
  const files = names.map((name) => ({ name, text: async () => "" }) as unknown as File);
  return { target: { files, value: "folder" } } as unknown as ChangeEvent<HTMLInputElement>;
}

const sampleRow: UsageRow = {
  date: "2026-12-16",
  tool: "claude-code",
  model: "claude-opus-5-5",
  input_tokens: 500,
  output_tokens: 250,
  cache_tokens: 1000,
};

describe("useUsageImport", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    setOnline(true);
    mocks.loadQueue.mockResolvedValue([]);
    mocks.saveQueue.mockResolvedValue(undefined);
    mocks.clearQueue.mockResolvedValue(undefined);
    mocks.supabase.rpc.mockResolvedValue({ error: null });
    mocks.parseFiles.mockResolvedValue([sampleRow]);
  });

  it("queues rows offline when navigator.onLine is false and flushes them when back online", async () => {
    setOnline(false);
    const onError = vi.fn();
    const onUploaded = vi.fn();
    const langRef = { current: "en" as const };

    const { result } = renderHook(() =>
      useUsageImport({ demoMode: false, userId: "u1", langRef, onError, onUploaded, onLimits: vi.fn() }),
    );

    await act(async () => {
      await result.current.handleCsvPicked(makeCsvEvent("date,model,input_tokens,output_tokens\n2026-12-16,sonar-pro,1200,300"));
    });

    expect(mocks.supabase.rpc).not.toHaveBeenCalled();
    expect(mocks.saveQueue).toHaveBeenCalledWith("u1", [
      expect.objectContaining({ date: "2026-12-16", tool: "perplexity", model: "sonar-pro", input_tokens: 1200, output_tokens: 300 }),
    ]);
    expect(result.current.queued).toBe(1);

    // Coming back online flushes the queued rows once (overlapping online events are ignored via busy guard)
    const queuedRows = mocks.saveQueue.mock.calls[0][1] as UsageRow[];
    mocks.loadQueue.mockResolvedValue(queuedRows);
    let resolveRpc!: () => void;
    mocks.supabase.rpc.mockImplementationOnce(() => new Promise((r) => { resolveRpc = () => r({ error: null }); }));

    setOnline(true);
    act(() => {
      window.dispatchEvent(new Event("online"));
      window.dispatchEvent(new Event("online"));
    });
    await waitFor(() => expect(mocks.supabase.rpc).toHaveBeenCalledTimes(1));

    await act(async () => {
      resolveRpc();
    });
    await waitFor(() => expect(mocks.clearQueue).toHaveBeenCalledTimes(1));
    expect(result.current.queued).toBe(0);
    expect(onUploaded).toHaveBeenCalledTimes(1);
  });

  it("splits uploads larger than 1000 rows into chunks of 1000 RPC calls", async () => {
    const bigBatch = Array.from({ length: 1005 }, (_, i) => ({ ...sampleRow, model: `m-${i}` }));
    mocks.parseFiles.mockResolvedValueOnce(bigBatch);

    const onError = vi.fn();
    const onUploaded = vi.fn();
    const { result } = renderHook(() =>
      useUsageImport({ demoMode: false, userId: "u1", langRef: { current: "en" }, onError, onUploaded, onLimits: vi.fn() }),
    );

    await act(async () => {
      await result.current.handleFolderPicked(makeFolderEvent(["session.jsonl"]));
    });

    expect(mocks.supabase.rpc).toHaveBeenCalledTimes(2);
    expect((mocks.supabase.rpc.mock.calls[0][1] as { p_rows: UsageRow[] }).p_rows).toHaveLength(1000);
    expect((mocks.supabase.rpc.mock.calls[1][1] as { p_rows: UsageRow[] }).p_rows).toHaveLength(5);
    expect(onUploaded).toHaveBeenCalledTimes(1);
    expect(onError).toHaveBeenLastCalledWith(null);
  });

  it("reports localized errors for folders without jsonl files and invalid CSVs", async () => {
    const onError = vi.fn();
    const { result } = renderHook(() =>
      useUsageImport({ demoMode: false, userId: "u1", langRef: { current: "en" }, onError, onUploaded: vi.fn(), onLimits: vi.fn() }),
    );

    await act(async () => {
      await result.current.handleFolderPicked(makeFolderEvent(["notes.txt"]));
    });
    expect(onError).toHaveBeenLastCalledWith(translations.en.noJsonlFound);

    await act(async () => {
      await result.current.handleCsvPicked(makeCsvEvent("not,a,valid,csv"));
    });
    expect(onError).toHaveBeenLastCalledWith(translations.en.csvImportInvalid);
  });
});
