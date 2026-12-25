"use client";

import { useText } from "@/app/(workspace)/_components/language";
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
  const t = useText();
  const filters = useFilters();
  const path = reorder ? "/reorder" : admin ? "/admin/inventory" : "/inventory";
  const { data, error, busy, reload } = useResource<Page<Product>>(
    path + filters.query(["q", "status", "page"]),
    { live: true },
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
              {t("Receive stock")}
            </Link>
          )
        }
      />
      {admin && reorder && filters.get("received") === "1" && (
        <p className="inline-success" role="status">
          {t("Stock received.")}
        </p>
      )}
      <section className="panel dashboard-panel data-panel">
        <div className="filter-row">
          <label className="field">
            {t("Search products")}
            <input
              type="search"
              value={filters.get("q")}
              maxLength={150}
              placeholder={t("Name or product code")}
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
                aria-label={
                  reorder ? t("Re-order results") : t("Inventory results")
                }
                tabIndex={0}
              >
                <table
                  aria-label={
                    reorder ? t("Products to re-order") : t("Current inventory")
                  }
                >
                  <thead>
                    <tr>
                      <th scope="col">{t("Product")}</th>
                      <th scope="col" className="numeric numeric-center">
                        {t("On hand")}
                      </th>
                      <th scope="col" className="numeric numeric-center">
                        {t("Re-order point")}
                      </th>
                      <th scope="col">{t("Status")}</th>
                      {pricing && (
                        <>
                          <th scope="col" className="numeric">
                            {t("Average cost")}
                          </th>
                          <th scope="col" className="numeric">
                            {t("Stock value")}
                          </th>
                        </>
                      )}
                      {reorder && admin && (
                        <th scope="col">
                          <span className="visually-hidden">
                            {t("Actions")}
                          </span>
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
                          {product.reorder_point == null ? "—" : integer.format(product.reorder_point)}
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
                              {t("Receive")}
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
                  ? t("No products match these re-order filters.")
                  : t("No products match these filters.")}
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
