"use client";

import { useDeferredValue, useState } from "react";
import { currency, integer, type Page, type Product } from "@/lib/sell-room";
import { Notice, Pagination, ProductName } from "./page-ui";
import { useResource } from "./use-resource";

export function ProductPicker({
  onChoose,
  initialQuery = "",
  admin = false,
  disabled = false,
  blocked = [],
}: {
  onChoose: (product: Product) => void;
  initialQuery?: string;
  admin?: boolean;
  disabled?: boolean;
  blocked?: number[];
}) {
  const [search, setSearch] = useState(initialQuery);
  const [page, setPage] = useState(1);
  const q = useDeferredValue(search);
  const query = new URLSearchParams({ q, page: String(page) });
  const { data, error, busy, reload } = useResource<Page<Product>>(
    (admin ? "/admin/inventory" : "/inventory") + "?" + query,
  );

  return (
    <section className="panel dashboard-panel" aria-labelledby="product-picker">
      <h2 id="product-picker">{admin ? "Select product" : "Add products"}</h2>
      <label className="field picker-search">
        Search products
        <input
          type="search"
          maxLength={150}
          placeholder="Name or product code"
          value={search}
          disabled={disabled}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
        />
      </label>
      {busy && <Notice message="Loading products…" />}
      {error && <Notice message={error} error retry={reload} />}
      {data && (
        <>
          {data.data.length ? (
            <div className="table-scroll">
              <table aria-label="Available products">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    <th scope="col" className="numeric numeric-center">
                      Available
                    </th>
                    <th scope="col" className="numeric">
                      {admin ? "Unit cost" : "Price"}
                    </th>
                    <th scope="col">
                      <span className="visually-hidden">Choose product</span>
                    </th>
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
                      <td className="numeric">
                        {currency.format(
                          Number(
                            admin ? product.unit_cost : product.selling_price,
                          ),
                        )}
                      </td>
                      <td>
                        <button
                          type="button"
                          className="secondary-button"
                          disabled={
                            disabled ||
                            (!admin && product.stock_quantity === 0) ||
                            blocked.includes(product.id)
                          }
                          aria-label={
                            (admin ? "Select " : "Add ") + product.name
                          }
                          onClick={() => onChoose(product)}
                        >
                          {admin
                            ? "Select"
                            : blocked.includes(product.id)
                              ? "In cart"
                              : "Add"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="list-empty">No matching products.</p>
          )}
          <Pagination result={data} onPage={setPage} />
        </>
      )}
    </section>
  );
}
