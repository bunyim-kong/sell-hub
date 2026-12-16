import type { ReactNode } from "react";
import {
  integer,
  type Page,
  type Product,
  type StockStatus,
} from "@/lib/sell-room";
import { FilterSelect } from "./filter-select";

export const statuses: Record<StockStatus, string> = {
  in_stock: "In stock",
  low_stock: "Low stock",
  out_of_stock: "Out of stock",
};

export function PageHeading({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <header className="page-header">
      <div>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {action}
    </header>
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
  return (
    <div
      className={
        error
          ? "dashboard-error form-error"
          : "panel dashboard-panel empty-compact"
      }
      role={error ? "alert" : "status"}
    >
      {message}
      {retry && (
        <button
          className="secondary-button retry-button"
          type="button"
          onClick={retry}
        >
          Try again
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
  return <span className={"status-pill " + status}>{statuses[status]}</span>;
}

export function Pagination<T>({
  result,
  onPage,
}: {
  result: Page<T>;
  onPage: (page: number) => void;
}) {
  if (result.last_page < 2 && result.current_page <= 1) return null;

  return (
    <nav aria-label="Result pages" className="pagination">
      <span>
        Page {integer.format(result.current_page)} of{" "}
        {integer.format(result.last_page)}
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
          Previous
        </button>
        <button
          type="button"
          className="secondary-button"
          disabled={result.current_page >= result.last_page}
          onClick={() => onPage(result.current_page + 1)}
        >
          Next
        </button>
      </div>
    </nav>
  );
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
