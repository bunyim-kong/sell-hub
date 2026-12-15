"use client";

import Link from "next/link";
import { currency, displayDate, integer, type Page, type Transaction } from "@/lib/sell-room";
import { Notice, PageHeading, Pagination } from "../_components/page-ui";
import { useAccount } from "../_components/workspace-shell";
import { useFilters, useResource } from "../_components/use-resource";

export function Transactions() {
  const admin = useAccount().role === "admin";
  const filters = useFilters();
  const query = filters.query(admin ? ["q", "type", "from", "to", "page"] : ["q", "from", "to", "page"]);
  const { data, busy, error, reload } = useResource<Page<Transaction>>((admin ? "/admin/transactions" : "/transactions") + query);

  return (
    <>
      <PageHeading title="Transactions" description={admin ? "Review recorded sales and stock receipts." : "Review the sales you recorded."} />
      <section className="panel dashboard-panel">
        <div className="filter-row">
          <label className="field">Search transactions
            <input type="search" maxLength={150} placeholder="Product, invoice, or reference" value={filters.get("q")}
              onChange={(event) => filters.set({ q: event.target.value })} />
          </label>
          {admin && <label className="field">Type
            <select value={filters.get("type")} onChange={(event) => filters.set({ type: event.target.value })}>
              <option value="">All transactions</option><option value="sale">Sales</option><option value="stock_in">Stock-in</option>
            </select>
          </label>}
          <label className="field">From
            <input type="date" value={filters.get("from")} max={filters.get("to") || undefined}
              onChange={(event) => filters.set({ from: event.target.value })} />
          </label>
          <label className="field">To
            <input type="date" value={filters.get("to")} min={filters.get("from") || undefined}
              onChange={(event) => filters.set({ to: event.target.value })} />
          </label>
        </div>
        {busy && <Notice message="Loading transactions…" />}
        {error && <Notice message={error} error retry={reload} />}
        {data && <>
          {data.data.length ? <div className="table-scroll">
            <table aria-label="Transactions">
              <thead><tr>
                <th scope="col">Reference</th><th scope="col">Type</th><th scope="col">Product</th>
                <th scope="col" className="numeric">Qty</th><th scope="col" className="numeric">Total</th>
                <th scope="col">Date</th><th scope="col">Note</th>
              </tr></thead>
              <tbody>{data.data.map((row) => (
                <tr key={row.type + row.id}>
                  <td>{row.type === "sale"
                    ? <Link className="text-link" href={"/sales/" + encodeURIComponent(row.reference)}>{row.reference}</Link>
                    : row.reference}
                    {row.invoice_number && <span className="subtext">Invoice {row.invoice_number}</span>}
                  </td>
                  <td>{row.type === "sale" ? "Sale" : row.receipt_kind === "opening" ? "Opening stock" : "Stock-in"}</td>
                  <td><strong>{row.product_name}</strong>
                    {row.product_name_km && <span className="subtext" lang="km">{row.product_name_km}</span>}
                    <span className="subtext">{row.product_code}</span>
                  </td>
                  <td className="numeric">{integer.format(row.quantity)}</td>
                  <td className="numeric">{currency.format(Number(row.total))}</td>
                  <td>{displayDate(row.occurred_at, { dateStyle: "medium", timeStyle: "short" })}</td>
                  <td>{row.note || "—"}</td>
                </tr>
              ))}</tbody>
            </table>
          </div> : <p className="list-empty">No transactions match these filters.</p>}
          <Pagination result={data} onPage={(page) => filters.set({ page: String(page) })} />
        </>}
      </section>
    </>
  );
}
