"use client";

import { useRef } from "react";

function uuid() {
  const value = crypto.getRandomValues(new Uint8Array(16));
  value[6] = (value[6] & 0x0f) | 0x40;
  value[8] = (value[8] & 0x3f) | 0x80;
  const hex = Array.from(value, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return [hex.slice(0, 8), hex.slice(8, 12), hex.slice(12, 16), hex.slice(16, 20), hex.slice(20)].join("-");
}

export function useTransactionKey() {
  const last = useRef<{ body: string; key: string } | null>(null);

  return {
    keyFor: (payload: object) => {
      const body = JSON.stringify(payload);
      if (last.current?.body !== body) last.current = { body, key: uuid() };
      return last.current.key;
    },
    clear: () => { last.current = null; },
  };
}
