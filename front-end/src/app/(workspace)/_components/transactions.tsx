"use client";

import {
  useDisplayDate,
  useText,
} from "@/app/(workspace)/_components/language";
import Link from "next/link";
import {
  currency,
  integer,
  type Page,
  type Transaction,
} from "@/lib/sell-room";
import { workspaceHref } from "@/lib/workspace-href";
import { DateFilter } from "./date-filter";
import { FilterSelect } from "./filter-select";
import { Notice, PageHeading, Pagination, ProductName } from "./page-ui";
import { useFilters, useResource } from "./use-resource";

export function Transactions({ admin = false }: { admin?: boolean }) {
  const t = useText();
  const displayDate = useDisplayDate();
  const filters = useFilters();
  const query = filters.query(
    admin ? ["q", "type", "from", "to", "page"] : ["q", "from", "to", "page"],
  );
  const { data, busy, error, reload } = useResource<Page<Transaction>>(
    (admin ? "/admin/transactions" : "/transactions") + query,
    { live: true },
  );

  return (
    <>
      <PageHeading
        title="Transactions"
        description={
          admin
            ? "Review recorded sales and stock receipts."
            : "Review the sales you recorded."
        }
      />
      <section className="panel dashboard-panel data-panel">
        <div className="filter-row">
          <label className="field">
            {t("Search transactions")}
            <input
              type="search"
              maxLength={150}
              placeholder={t("Product, invoice, or reference")}
              value={filters.get("q")}
              onChange={(event) => filters.set({ q: event.target.value })}
            />
          </label>
          {admin && (
            <FilterSelect
              label="Type"
              value={filters.get("type")}
              options={[
                ["", "All transactions"],
                ["sale", "Sales"],
                ["stock_in", "Stock-in"],
              ]}
              onChange={(type) => filters.set({ type })}
            />
          )}
          <DateFilter
            label="From"
            clearable
            value={filters.get("from")}
            max={filters.get("to") || undefined}
            onChange={(from) => filters.set({ from })}
          />
          <DateFilter
            label="To"
            clearable
            value={filters.get("to")}
            min={filters.get("from") || undefined}
            onChange={(to) => filters.set({ to })}
          />
        </div>
        {busy && <Notice message="Loading transactions…" />}
        {error && <Notice message={error} error retry={reload} />}
        {data && (
          <>
            {data.data.length ? (
              <div
                className="table-scroll"
                role="region"
                aria-label={t("Transaction results")}
                tabIndex={0}
              >
                <table aria-label={t("Transactions")}>
                  <thead>
                    <tr>
                      <th scope="col">{t("Reference")}</th>
                      <th scope="col">{t("Type")}</th>
                      <th scope="col">{t("Product")}</th>
                      <th scope="col" className="numeric numeric-center">
                        {t("Qty")}
                      </th>
                      <th scope="col" className="numeric">
                        {t("Total")}
                      </th>
                      <th scope="col">{t("Date")}</th>
                      <th scope="col">{t("Note")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.data.map((row) => (
                      <tr key={row.type + row.id}>
                        <td>
                          {row.type === "sale" ? (
                            <Link
                              className="text-link"
                              href={workspaceHref(
                                admin ? "admin" : "staff",
                                "/sales/" + encodeURIComponent(row.reference),
                              )}
                            >
                              {row.reference}
                            </Link>
                          ) : (
                            row.reference
                          )}
                          {row.invoice_number && (
                            <span className="subtext">
                              {t("Invoice")} {row.invoice_number}
                            </span>
                          )}
                        </td>
                        <td>
                          {row.type === "sale"
                            ? t("Sale")
                            : row.receipt_kind === "opening"
                              ? t("Opening stock")
                              : t("Stock-in")}
                        </td>
                        <td>
                          <ProductName
                            product={{
                              name: row.product_name,
                              name_km: row.product_name_km,
                              code: row.product_code,
                            }}
                          />
                        </td>
                        <td className="numeric numeric-center">
                          {integer.format(row.quantity)}
                        </td>
                        <td className="numeric">
                          {row.total == null ? "—" : currency.format(Number(row.total))}
                        </td>
                        <td>
                          {displayDate(row.occurred_at, {
                            dateStyle: "medium",
                            timeStyle: "short",
                          })}
                        </td>
                        <td>{row.note || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="list-empty">
                {t("No transactions match these filters.")}
              </p>
            )}
            <Pagination
              result={data}
              onPage={(page) => filters.set({ page: String(page) })}
            />
          </>
        )}
      </section>
    </>
  );
}
