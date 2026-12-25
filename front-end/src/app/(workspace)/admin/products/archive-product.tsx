"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { useText } from "@/app/(workspace)/_components/language";
import { errorMessage, sellRoom, type Product } from "@/lib/sell-room";

export function ArchiveProduct({
  product,
  close,
  onArchived,
}: {
  product: Product;
  close: () => void;
  onArchived: () => void;
}) {
  const t = useText();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    cancelRef.current?.focus();
    return () => dialog.close();
  }, []);

  async function confirmArchive() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await sellRoom.archiveProduct(product.id);
      onArchived();
    } catch (cause) {
      setError(errorMessage(cause));
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="panel product-editor-dialog"
      aria-labelledby="archive-heading"
      aria-describedby="archive-description"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <header className="product-editor-heading">
        <h2 id="archive-heading">{t("Archive {name}?", { name: product.name })}</h2>
      </header>
      <div className="stack-form">
        <p id="archive-description" className="subtext">
          {t("Are you sure? The product will be removed from active inventory and sales. Its transaction history stays available.")}
        </p>
        {error && <p className="form-error" role="alert">{t(error)}</p>}
        <div className="action-list product-editor-actions">
          <button ref={cancelRef} className="secondary-button" type="button" disabled={busy} onClick={close}>
            {t("Cancel")}
          </button>
          <button className="secondary-button danger-button" type="button" disabled={busy} onClick={confirmArchive}>
            {t(busy ? "Archiving…" : "Archive product")}
          </button>
        </div>
      </div>
    </dialog>
  );
}
