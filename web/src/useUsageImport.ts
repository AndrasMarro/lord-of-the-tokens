import { useCallback, useEffect, useState, type ChangeEvent, type MutableRefObject } from "react";
import { canRememberFolders, ensureRead, filesOf, forgetFolders, loadFolders, pickFolder, rememberFolder, type Dir } from "./folderMemory";
import { translations, type Lang } from "./i18n";
import { parseUsageCsv } from "./importCsv";
import { writeLimits, type LimitReading } from "./limits";
import { clearQueue, loadQueue, mergeQueue, saveQueue } from "./offlineCache";
import { parseFiles, type UsageRow } from "./parseLogs";
import { supabase } from "./supabase";
import { isNetworkError } from "./usageApi";

/** localStorage key of this browser's last successful upload time. */
const LAST_UPLOAD_KEY = "lott_last_upload";

type Options = {
  demoMode: boolean;
  userId: string | undefined;
  langRef: MutableRefObject<Lang>;
  onError: (msg: string | null) => void;
  onUploaded: () => void;
  onLimits: (reading: LimitReading) => void;
};

/** Manages browser log/CSV imports, remembered folders, chunked uploads, and the offline retry queue. */
export function useUsageImport({ demoMode, userId, langRef, onError, onUploaded, onLimits }: Options) {
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);
  const [queued, setQueued] = useState(0);
  const [savedDirs, setSavedDirs] = useState<Dir[]>([]);
  // Only this browser knows when it last uploaded; the database keeps no upload times.
  const [lastUpload, setLastUpload] = useState<Date | null>(() => {
    const iso = typeof localStorage === "undefined" ? null : localStorage.getItem(LAST_UPLOAD_KEY);
    const d = iso ? new Date(iso) : null;
    return d && !Number.isNaN(d.getTime()) ? d : null;
  });

  useEffect(() => {
    if (canRememberFolders) loadFolders().then(setSavedDirs).catch(() => {});
  }, []);

  /** Sends day rows in chunks of 1000 and refreshes the charts. Throws if the server cannot be reached. */
  const sendRows = useCallback(
    async (usage: UsageRow[]) => {
      if (!supabase) return;
      for (let i = 0; i < usage.length; i += 1000) {
        setImportStatus(
          translations[langRef.current].uploadingProgress(Math.min(i + 1000, usage.length), usage.length),
        );
        const { error: rpcErr } = await supabase.rpc("upload_my_usage", { p_rows: usage.slice(i, i + 1000) });
        if (rpcErr) throw new Error(rpcErr.message);
      }
      const now = new Date();
      localStorage.setItem(LAST_UPLOAD_KEY, now.toISOString());
      setLastUpload(now);
      onUploaded();
    },
    [langRef, onUploaded],
  );

  /** Uploads, or queues the rows when there is no connection (they go out when the browser is back online). */
  async function uploadRows(usage: UsageRow[]): Promise<"sent" | "queued"> {
    try {
      if (!navigator.onLine) throw new TypeError("offline");
      await sendRows(usage);
      return "sent";
    } catch (err) {
      if (!userId || !isNetworkError(err)) throw err;
      const queue = mergeQueue(await loadQueue(userId), usage);
      await saveQueue(userId, queue);
      setQueued(queue.length);
      setImportStatus(translations[langRef.current].queuedOffline(queue.length));
      return "queued";
    }
  }

  // Back online: send what waited in the queue. A failed try leaves it queued.
  useEffect(() => {
    if (demoMode || !supabase || !userId) return;
    let busy = false;
    const flush = async () => {
      if (busy || !navigator.onLine) return;
      busy = true;
      try {
        const queue = await loadQueue(userId);
        setQueued(queue.length);
        if (queue.length === 0) return;
        await sendRows(queue);
        await clearQueue();
        setQueued(0);
        setImportStatus(translations[langRef.current].queueSent(queue.length));
      } catch {
        // stays queued
      } finally {
        busy = false;
      }
    };
    void flush();
    window.addEventListener("online", flush);
    return () => window.removeEventListener("online", flush);
  }, [demoMode, userId, sendRows, langRef]);

  async function importFiles(files: File[]) {
    if (!supabase || files.length === 0) return;
    const msgs = translations[langRef.current];
    onError(null);
    setImporting(true);
    try {
      const logCount = files.filter((f) => f.name.endsWith(".jsonl")).length;
      if (logCount === 0) {
        setImportStatus(null);
        onError(msgs.noJsonlFound);
        return;
      }
      setImportStatus(msgs.readingFilesCount(logCount));
      const usage = await parseFiles(
        files,
        (done, total) => setImportStatus(translations[langRef.current].readingFileProgress(done, total)),
        (reading) => {
          writeLimits(reading);
          onLimits(reading);
        },
      );
      if (usage.length === 0) {
        setImportStatus(translations[langRef.current].noUsageFoundInLogs);
        return;
      }
      if ((await uploadRows(usage)) === "sent") setImportStatus(translations[langRef.current].uploadDone(usage.length));
    } catch (err) {
      setImportStatus(null);
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setImporting(false);
    }
  }

  async function handleCsvPicked(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!supabase || !file) return;
    const msgs = translations[langRef.current];
    onError(null);
    setImporting(true);
    try {
      const { rows, skipped } = parseUsageCsv(await file.text());
      if (rows.length === 0) {
        setImportStatus(null);
        onError(msgs.csvImportInvalid);
        return;
      }
      if ((await uploadRows(rows)) === "sent") setImportStatus(msgs.csvImportDone(rows.length, skipped));
    } catch (err) {
      setImportStatus(null);
      onError(err instanceof Error ? err.message : String(err));
    } finally {
      setImporting(false);
    }
  }

  function handleFolderPicked(e: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = "";
    return importFiles(files);
  }

  async function handlePickRemembered() {
    try {
      const dir = await pickFolder();
      setSavedDirs(await rememberFolder(dir));
      await importFiles(await filesOf(dir));
    } catch (err) {
      if ((err as Error).name !== "AbortError") onError(err instanceof Error ? err.message : String(err));
    }
  }

  async function handleRefreshSaved() {
    onError(null);
    const files: File[] = [];
    const missing: string[] = [];
    // Ask for every folder first, while the click is still fresh.
    const ok: Dir[] = [];
    for (const dir of savedDirs) {
      try {
        (await ensureRead(dir)) ? ok.push(dir) : missing.push(dir.name);
      } catch {
        missing.push(dir.name);
      }
    }
    for (const dir of ok) {
      try {
        files.push(...(await filesOf(dir)));
      } catch {
        missing.push(dir.name);
      }
    }
    if (missing.length > 0) onError(translations[langRef.current].folderAccessMissing(missing.join(", ")));
    if (files.length > 0) await importFiles(files);
  }

  /** Account deleted: the storage is wiped by clearLocalAppData, this clears what the tab still shows. */
  const resetLocalState = useCallback(() => {
    setSavedDirs([]);
    setLastUpload(null);
  }, []);

  async function handleForgetFolders() {
    await forgetFolders();
    setSavedDirs([]);
  }

  return {
    importStatus,
    importing,
    queued,
    lastUpload,
    savedFolders: savedDirs.map((d) => d.name),
    handleCsvPicked,
    handleFolderPicked,
    handlePickRemembered,
    handleRefreshSaved,
    handleForgetFolders,
    resetLocalState,
  };
}
