"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, errorMessage, sellRoom } from "@/lib/sell-room";

type Result<T> = { key: string; data: T; error?: never } | { key: string; data?: never; error: string };

export function useResource<T>(path: string | null) {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<Result<T>>();
  const key = path + ":" + attempt;

  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    void sellRoom.read<T>(path, controller.signal).then((data) => {
      if (!controller.signal.aborted) setResult({ key, data });
    }).catch((cause: unknown) => {
      if (controller.signal.aborted) return;
      if (cause instanceof ApiError && cause.status === 401) router.replace("/login");
      setResult({ key, error: errorMessage(cause) });
    });

    return () => controller.abort();
  }, [path, key, router]);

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
