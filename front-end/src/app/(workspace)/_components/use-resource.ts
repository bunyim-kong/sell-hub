"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, errorMessage, sellRoom } from "@/lib/sell-room";

type Result<T> = { key: string; data?: T; error?: string };

const refreshInterval = 4_000;

export function useResource<T>(
  path: string | null,
  {
    live = false,
    read = sellRoom.read<T>,
  }: { live?: boolean; read?: (path: string, signal: AbortSignal) => Promise<T> } = {},
) {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T>>();
  const key = path + ":" + attempt;

  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    let timer: number | undefined;
    let running = false;

    async function refresh(resource: string) {
      if (running || controller.signal.aborted) return;
      running = true;
      window.clearTimeout(timer);

      try {
        const data = await read(resource, controller.signal);
        if (!controller.signal.aborted) setResult({ key, data });
      } catch (cause: unknown) {
        if (controller.signal.aborted) return;
        if (cause instanceof ApiError && cause.status === 401) router.replace("/login");
        setResult((previous) => ({
          key,
          data: previous?.key === key ? previous.data : undefined,
          error: errorMessage(cause),
        }));
      } finally {
        running = false;
        if (live && !controller.signal.aborted && !document.hidden && navigator.onLine) {
          timer = window.setTimeout(refreshIfVisible, refreshInterval);
        }
      }
    }

    function refreshIfVisible() {
      if (path !== null && !document.hidden && navigator.onLine) void refresh(path);
    }

    void refresh(path);
    if (live) {
      document.addEventListener("visibilitychange", refreshIfVisible);
      window.addEventListener("online", refreshIfVisible);
    }

    return () => {
      controller.abort();
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", refreshIfVisible);
      window.removeEventListener("online", refreshIfVisible);
    };
  }, [path, key, router, live, read]);

  const current = result?.key === key ? result : undefined;
  return {
    data: current?.data,
    error: current?.error,
    busy: current === undefined,
    reload: () => setAttempt((value) => value + 1),
  };
}

export function useFilters() {
  const current = useSearchParams();

  function set(values: Record<string, string>) {
    const next = new URLSearchParams(current?.toString());
    if (!Object.hasOwn(values, "page")) next.delete("page");

    for (const [name, value] of Object.entries(values)) {
      if (value) next.set(name, value);
      else next.delete(name);
    }

    const query = next.toString();
    window.history.replaceState(null, "", window.location.pathname + (query ? "?" + query : ""));
  }

  function query(names: string[]) {
    const params = new URLSearchParams();
    for (const name of names) {
      const value = current?.get(name);
      if (value) params.set(name, value);
    }
    const query = params.toString();
    return query ? "?" + query : "";
  }

  return { get: (name: string) => current?.get(name) ?? "", set, query };
}
