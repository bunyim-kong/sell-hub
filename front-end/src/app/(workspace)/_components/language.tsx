"use client";

import { createContext, useContext } from "react";
import { displayDate, type Language } from "@/lib/sell-room";
import { khmer } from "@/lib/khmer";

export const WorkspaceLanguage = createContext<Language>("en");

export function useLanguage() {
  return useContext(WorkspaceLanguage);
}

export function useDisplayDate() {
  const language = useLanguage();
  return (value: string, options: Intl.DateTimeFormatOptions) =>
    displayDate(value, options, language);
}

export function useText() {
  const language = useLanguage();
  return (message: string, values?: Record<string, string>) => {
    const text = language === "km" ? (khmer[message] ?? message) : message;
    return values
      ? text.replace(/\{(\w+)\}/g, (token, key: string) => values[key] ?? token)
      : text;
  };
}
