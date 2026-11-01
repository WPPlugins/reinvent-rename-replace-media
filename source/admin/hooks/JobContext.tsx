import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { api } from "@/api/client";
import type { Progress, RenamePlan, Status } from "@/api/types";
import { delay, devLog } from "@lib/log";
import { shortErrorMessage } from "./utils";

interface JobContextType {
  /** Last /status payload (null until loaded). */
  status: Status | null;
  /** Live progress while a bulk rename runs. */
  progress: Progress | null;
  running: boolean;
  /** The server is slow; we are retrying (attempt number). */
  retrying: number;
  error: string;
  refresh: () => Promise<void>;
  /** Start a bulk rename and drive it. Resolves true when the server accepted it. */
  start: (plan: RenamePlan) => Promise<boolean>;
  cancel: () => Promise<void>;
  /** The job that just finished in this page view, for a result message. */
  lastJob: Progress | null;
  clearLastJob: () => void;
  /** Bumped every time files change (job done, rename, replace, undo), so lists reload. */
  resultsVersion: number;
  bumpResults: () => void;
}

const JobContext = createContext<JobContextType | undefined>(undefined);

const MAX_RETRIES = 6;

/**
 * Drives the bulk rename job from the browser: calls /job/step until it's done, retrying
 * timeouts with backoff. A job that is running when the page loads is picked up again.
 */
export function JobProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<Status | null>(null);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [retrying, setRetrying] = useState(0);
  const [error, setError] = useState("");
  const [resultsVersion, setResultsVersion] = useState(0);
  const [lastJob, setLastJob] = useState<Progress | null>(null);
  const looping = useRef(false);
  const stopped = useRef(false);

  const bumpResults = useCallback(() => setResultsVersion((v) => v + 1), []);
  const clearLastJob = useCallback(() => setLastJob(null), []);

  const refresh = useCallback(async () => {
    try {
      const next = await api.status();
      setStatus(next);
      if (next.job?.status !== "running") {
        setProgress(null);
      }
    } catch (e: any) {
      setError(shortErrorMessage(e));
    }
  }, []);

  const loop = useCallback(async () => {
    if (looping.current) {
      return;
    }
    looping.current = true;
    stopped.current = false;
    setError("");
    let failures = 0;
    let last: Progress | null = null;
    try {
      while (!stopped.current) {
        let next: Progress;
        try {
          next = await api.job.step();
          failures = 0;
          setRetrying(0);
        } catch (e: any) {
          failures += 1;
          devLog.warn("Job step failed", e);
          if (failures > MAX_RETRIES) {
            setError(shortErrorMessage(e, "The rename stopped responding."));
            break;
          }
          setRetrying(failures);
          await delay(Math.min(30000, 2000 * 2 ** (failures - 1)));
          continue;
        }
        last = next;
        setProgress(next);
        if (next.status !== "running") {
          break;
        }
        if (next.busy) {
          await delay(3000);
        }
      }
      if (last && (last.status === "done" || last.status === "failed")) {
        setLastJob(last);
      }
      if (last?.status === "failed") {
        setError(last.errors?.[last.errors.length - 1]?.message || "The rename stopped because of an error.");
      }
    } finally {
      looping.current = false;
      setRetrying(0);
      await refresh();
      bumpResults();
    }
  }, [refresh, bumpResults]);

  const start = useCallback(
    async (plan: RenamePlan) => {
      setError("");
      setLastJob(null);
      try {
        const first = await api.job.start(plan);
        setProgress(first);
        if (first.status === "running") {
          void loop();
        } else {
          if (first.status === "done" || first.status === "failed") {
            setLastJob(first);
          }
          await refresh();
          bumpResults();
        }
        return true;
      } catch (e: any) {
        setError(shortErrorMessage(e));
        return false;
      }
    },
    [loop, refresh, bumpResults],
  );

  const cancel = useCallback(async () => {
    stopped.current = true;
    try {
      await api.job.cancel();
    } catch (e: any) {
      setError(shortErrorMessage(e));
    }
    setProgress(null);
    await refresh();
    bumpResults();
  }, [refresh, bumpResults]);

  // Load status once, and resume driving a job that is already running (e.g. after a reload).
  useEffect(() => {
    void (async () => {
      try {
        const first = await api.status();
        setStatus(first);
        if (first.job?.status === "running") {
          setProgress(first.job);
          void loop();
        }
      } catch (e: any) {
        setError(shortErrorMessage(e));
      }
    })();
    return () => {
      stopped.current = true;
    };
  }, [loop]);

  const running = progress?.status === "running";

  return (
    <JobContext.Provider
      value={{
        status,
        progress,
        running,
        retrying,
        error,
        refresh,
        start,
        cancel,
        lastJob,
        clearLastJob,
        resultsVersion,
        bumpResults,
      }}
    >
      {children}
    </JobContext.Provider>
  );
}

/**
 * Access job state.
 */
export default function useJob(): JobContextType {
  const ctx = useContext(JobContext);
  if (!ctx) {
    throw new Error("useJob must be used inside JobProvider");
  }
  return ctx;
}
