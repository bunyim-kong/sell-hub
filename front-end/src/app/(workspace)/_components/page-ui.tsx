"use client";

import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  integer,
  type Page,
  type Product,
  type StockStatus,
} from "@/lib/sell-room";
import { FilterSelect } from "./filter-select";
import { useText } from "./language";
import { useWorkspaceHeadingTarget } from "./workspace-shell";

export const statuses: Record<StockStatus, string> = {
  in_stock: "In stock",
  low_stock: "Low stock",
  out_of_stock: "Out of stock",
};

export function PageHeading({
  title,
  titleValues,
  description,
  action,
  className,
}: {
  title: string;
  titleValues?: Record<string, string>;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  const t = useText();
  const target = useWorkspaceHeadingTarget();
  if (!target) return null;

  return createPortal(
    <div className={className ? `page-header ${className}` : "page-header"}>
      <div>
        <h1>{t(title, titleValues)}</h1>
        {description && <p>{t(description)}</p>}
      </div>
      {action}
    </div>,
    target,
  );
}

export function Notice({
  message,
  error = false,
  retry,
}: {
  message: string;
  error?: boolean;
  retry?: () => void;
}) {
  const t = useText();
  return (
    <div
      className={
        error
          ? "dashboard-error form-error"
          : "panel dashboard-panel empty-compact"
      }
      role={error ? "alert" : "status"}
    >
      {t(message)}
      {retry && (
        <button
          className="secondary-button retry-button"
          type="button"
          onClick={retry}
        >
          {t("Try again")}
        </button>
      )}
    </div>
  );
}

export function ProductName({
  product,
}: {
  product: Pick<Product, "name" | "name_km"> & Partial<Pick<Product, "code">>;
}) {
  return (
    <>
      <span className="product-name">
        {product.name}
        {product.name_km && (
          <>
            {" -\u00a0"}
            <span lang="km">{product.name_km}</span>
          </>
        )}
      </span>
      {product.code && <span className="subtext">{product.code}</span>}
    </>
  );
}

export function Status({ status }: { status: StockStatus }) {
  const t = useText();
  return <span className={"status-pill " + status}>{t(statuses[status])}</span>;
}

export function Pagination<T>({
  result,
  onPage,
}: {
  result: Page<T>;
  onPage: (page: number) => void;
}) {
  const t = useText();
  if (result.last_page < 2 && result.current_page <= 1) return null;

  return (
    <nav aria-label={t("Result pages")} className="pagination">
      <span>
        {t("Page {page} of {total}", {
          page: integer.format(result.current_page),
          total: integer.format(result.last_page),
        })}
      </span>
      <div className="action-list">
        <button
          type="button"
          className="secondary-button"
          disabled={result.current_page <= 1}
          onClick={() =>
            onPage(Math.min(result.last_page, result.current_page - 1))
          }
        >
          {t("Previous")}
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={result.current_page >= result.last_page}
          onClick={() => onPage(result.current_page + 1)}
        >
          {t("Next")}
        </button>
      </div>
    </nav>
  );
}

export function PageLoading() {
  const t = useText();
  return <p role="status">{t("Loading page…")}</p>;
}

export function StatusSelect({
  value,
  onChange,
}: {
  value: string;
  onChange: (status: string) => void;
}) {
  return (
    <FilterSelect
      label="Stock status"
      value={value}
      options={[["", "All statuses"], ...Object.entries(statuses)]}
      onChange={onChange}
    />
  );
}
