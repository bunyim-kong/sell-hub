"use client";

import Link from "next/link";
import { currency, integer, type Page, type Product } from "@/lib/sell-room";
import { useFilters, useResource } from "./use-resource";
import {
  Notice,
  PageHeading,
  Pagination,
  ProductName,
  Status,
  StatusSelect,
} from "./page-ui";

export function InventoryView({
  admin = false,
  reorder = false,
}: {
  admin?: boolean;
  reorder?: boolean;
}) {
  const filters = useFilters();
  const path = reorder ? "/reorder" : admin ? "/admin/inventory" : "/inventory";
  const { data, error, busy, reload } = useResource<Page<Product>>(
    path + filters.query(["q", "status", "page"]),
  );
  const pricing = admin && !reorder;

  return (
    <>
      <PageHeading
        title={reorder ? "Re-order list" : "Inventory"}
        description={
          reorder
            ? "Products at or below their re-order point."
            : "Current stock levels and re-order points."
        }
        action={
          admin && (
            <Link className="secondary-button" href="/admin/stock-in">
              Receive stock
            </Link>
          )
        }
      />
      <section className="panel dashboard-panel data-panel">
        <div className="filter-row">
          <label className="field">
            Search products
            <input
              type="search"
              value={filters.get("q")}
              maxLength={150}
              placeholder="Name or product code"
              onChange={(event) => filters.set({ q: event.target.value })}
            />
          </label>
          <StatusSelect
            value={filters.get("status")}
            onChange={(status) => filters.set({ status })}
          />
        </div>
        {busy && <Notice message="Loading stock levels…" />}
        {error && <Notice message={error} error retry={reload} />}
        {data && (
          <>
            {data.data.length ? (
              <div
                className="table-scroll"
                role="region"
                aria-label={reorder ? "Re-order results" : "Inventory results"}
                tabIndex={0}
              >
                <table
                  aria-label={
                    reorder ? "Products to re-order" : "Current inventory"
                  }
                >
                  <thead>
                    <tr>
                      <th scope="col">Product</th>
                      <th scope="col" className="numeric numeric-center">
                        On hand
                      </th>
                      <th scope="col" className="numeric numeric-center">
                        Re-order point
                      </th>
                      <th scope="col">Status</th>
                      {pricing && (
                        <>
                          <th scope="col" className="numeric">
                            Average cost
                          </th>
                          <th scope="col" className="numeric">
                            Stock value
                          </th>
                        </>
                      )}
                      {reorder && admin && (
                        <th scope="col">
                          <span className="visually-hidden">Actions</span>
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody>
                    {data.data.map((product) => (
                      <tr key={product.id}>
                        <td>
                          <ProductName product={product} />
                        </td>
                        <td className="numeric numeric-center">
                          {integer.format(product.stock_quantity)}
                        </td>
                        <td className="numeric numeric-center">
                          {integer.format(product.reorder_point)}
                        </td>
                        <td>
                          <Status status={product.stock_status} />
                        </td>
                        {pricing && (
                          <>
                            <td className="numeric">
                              {product.average_unit_cost == null
                                ? "—"
                                : "$" + product.average_unit_cost}
                            </td>
                            <td className="numeric">
                              {product.stock_value == null
                                ? "—"
                                : currency.format(Number(product.stock_value))}
                            </td>
                          </>
                        )}
                        {reorder && admin && (
                          <td>
                            <Link
                              className="secondary-button"
                              href={
                                "/admin/stock-in?q=" +
                                encodeURIComponent(product.code)
                              }
                            >
                              Receive
                            </Link>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="list-empty">
                {reorder
                  ? "No products match these re-order filters."
                  : "No products match these filters."}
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
