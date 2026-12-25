"use client";

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import { useText } from "@/app/(workspace)/_components/language";
import { Icon } from "@/app/(workspace)/_components/workspace-icons";
import { errorMessage, sellRoom } from "@/lib/sell-room";

export function ProductImport({
  close,
  onImported,
}: {
  close: () => void;
  onImported: (count: number) => void;
}) {
  const t = useText();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const submitting = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;
    const file = new FormData(event.currentTarget).get("workbook");
    if (!(file instanceof File) || !file.size) {
      setError("Choose an Excel workbook.");
      return;
    }

    submitting.current = true;
    setBusy(true);
    setError("");
    try {
      const { data } = await sellRoom.importProducts(file);
      onImported(data.count);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="panel product-editor-dialog"
      aria-labelledby="product-import-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <header className="product-editor-heading">
        <h2 id="product-import-title">{t("Import products from Excel")}</h2>
        <button
          type="button"
          className="secondary-button product-editor-close"
          aria-label={t("Close import")}
          disabled={busy}
          onClick={close}
        >
          <Icon name="x" />
        </button>
      </header>
      <form className="stack-form" onSubmit={submit}>
        <p id="product-import-help" className="subtext">
          {t("Use a sheet with a Name column, or download the template. Quantity is optional and defaults to zero. Blank codes are generated automatically. Add missing prices, costs, and re-order points later in Products. Upload a .xlsx file with up to 500 rows and a maximum size of 2 MB.")}
        </p>
        <div>
          <a
            href="/api/admin/products/import-template"
            className="secondary-button"
            download="product-import-template.xlsx"
          >
            <Icon name="download-file" />
            {t("Download Excel template")}
          </a>
        </div>
        <label className="field">
          {t("Excel workbook")}
          <input
            type="file"
            name="workbook"
            accept=".xlsx"
            required
            disabled={busy}
            aria-describedby="product-import-help"
            onChange={() => setError("")}
          />
        </label>
        {error && <p className="form-error" role="alert">{t(error)}</p>}
        <div className="action-list product-editor-actions">
          <button className="secondary-button" type="button" onClick={close} disabled={busy}>
            {t("Cancel")}
          </button>
          <button className="action-button neutral-action" type="submit" disabled={busy}>
            {t(busy ? "Importing…" : "Import products")}
          </button>
        </div>
      </form>
    </dialog>
  );
}
