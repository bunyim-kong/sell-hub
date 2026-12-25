"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { integer, sellRoom, type Page, type Product } from "@/lib/sell-room";
import { useText } from "./language";
import { Icon } from "./workspace-icons";

export async function readReorderProducts(path: string, signal: AbortSignal) {
  const first = await sellRoom.read<Page<Product>>(path, signal);
  const ids = new Set(first.data.map(({ id }) => String(id)));

  for (let page = 2; page <= first.last_page; page++) {
    const result = await sellRoom.read<Page<Product>>(`${path}?page=${page}`, signal);
    for (const { id } of result.data) ids.add(String(id));
  }

  return { ids, total: first.total };
}

export function StockNotifications({
  accountId,
  ids,
  count,
  message,
  href,
  onNavigate,
}: {
  accountId: number;
  ids: ReadonlySet<string> | undefined;
  count: number;
  message: string;
  href: string;
  onNavigate: () => void;
}) {
  const t = useText();
  const panel = useRef<HTMLDivElement>(null);
  const storageKey = `sell-room:reorder-read:${accountId}`;
  const [readIds, setReadIds] = useState(() => {
    try {
      return (localStorage.getItem(storageKey) ?? "").split(",").filter(Boolean);
    } catch {
      return [];
    }
  });

  // Forget resolved products so that falling below the threshold again is a new alert.
  if (ids && readIds.some((id) => !ids.has(id))) {
    setReadIds(readIds.filter((id) => ids.has(id)));
  }

  useEffect(() => {
    try {
      if (readIds.length) localStorage.setItem(storageKey, readIds.join(","));
      else localStorage.removeItem(storageKey);
    } catch {
      // The current page can still track read alerts when storage is unavailable.
    }
  }, [readIds, storageKey]);

  const seen = new Set(readIds);
  const unread = ids && [...ids].some((id) => !seen.has(id));
  const status = t(unread ? "Unread" : "Read");

  function markRead() {
    if (ids && unread) setReadIds([...ids]);
  }

  return (
    <>
      <button
        type="button"
        className="secondary-button notification-bell"
        popoverTarget="stock-notifications"
        aria-haspopup="dialog"
        aria-label={count > 0
          ? `${t("Notifications")} (${message} ${status})`
          : `${t("Notifications")} (${message})`}
      >
        <Icon name="bell" />
        {count > 0 && (
          <span
            className="nav-count notification-count"
            data-unread={unread ? "" : undefined}
            aria-hidden="true"
          >
            {integer.format(count)}
          </span>
        )}
      </button>
      <div
        id="stock-notifications"
        ref={panel}
        className="notification-popover"
        popover="auto"
        role="dialog"
        aria-labelledby="stock-notifications-title"
        onToggle={(event) => {
          if (event.newState === "open") markRead();
        }}
      >
        <h2 id="stock-notifications-title">{t("Notifications")}</h2>
        <p className={unread ? "notification-stock-alert" : undefined}>{message}</p>
        {count > 0 && (
          <>
            <p className="notification-read-status">{status}</p>
            <Link
              href={href}
              onClick={() => {
                markRead();
                panel.current?.hidePopover();
                onNavigate();
              }}
            >
              {t("View re-order list")}
            </Link>
          </>
        )}
      </div>
    </>
  );
}
