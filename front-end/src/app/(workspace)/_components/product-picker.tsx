"use client";

import { useText } from "@/app/(workspace)/_components/language";
import { useDeferredValue, useState } from "react";
import { currency, integer, type Page, type Product } from "@/lib/sell-room";
import { Notice, Pagination, ProductName } from "./page-ui";
import { useResource } from "./use-resource";
import { Icon } from "./workspace-icons";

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
  const t = useText();
  const [search, setSearch] = useState(initialQuery);
  const [page, setPage] = useState(1);
  const q = useDeferredValue(search);
  const query = new URLSearchParams({ q, page: String(page) });
  const { data, error, busy, reload } = useResource<Page<Product>>(
    (admin ? "/admin/inventory" : "/inventory") + "?" + query,
    { live: true },
  );

  return (
    <section className="panel dashboard-panel" aria-labelledby="product-picker">
      <h2 id="product-picker">
        {admin ? t("Select product") : t("Add products")}
      </h2>
      <label className="field picker-search">
        {t("Search products")}
        <input
          type="search"
          maxLength={150}
          placeholder={t("Name or product code")}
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
              <table aria-label={t("Available products")}>
                <thead>
                  <tr>
                    <th scope="col">{t("Product")}</th>
                    <th scope="col" className="numeric numeric-center">
                      {t("Available")}
                    </th>
                    <th scope="col" className="numeric">
                      {admin ? t("Unit cost") : t("Price")}
                    </th>
                    <th scope="col" className="picker-action">
                      <span className="visually-hidden">
                        {t("Choose product")}
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {data.data.map((product) => {
                    const isBlocked = blocked.includes(product.id);
                    const inCart = !admin && isBlocked;
                    const price = admin ? product.unit_cost : product.selling_price;

                    return (
                      <tr key={product.id}>
                        <td>
                          <ProductName product={product} />
                        </td>
                        <td className="numeric numeric-center">
                          {integer.format(product.stock_quantity)}
                        </td>
                        <td className="numeric">
                          {price != null ? currency.format(Number(price)) : admin ? "—" : t("Price not set")}
                        </td>
                        <td className="picker-action">
                          <button
                            type="button"
                            className={inCart ? "secondary-button" : "secondary-button picker-add"}
                            disabled={
                              disabled ||
                              (!admin && (product.stock_quantity === 0 || product.selling_price == null)) ||
                              isBlocked
                            }
                            aria-label={t(
                              inCart ? "{name} is in cart" : admin ? "Select {name}" : "Add {name}",
                              { name: product.name },
                            )}
                            onClick={() => onChoose(product)}
                          >
                            {inCart ? t("In cart") : <Icon name="plus" />}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="list-empty">{t("No matching products.")}</p>
          )}
          <Pagination result={data} onPage={setPage} />
        </>
      )}
    </section>
  );
}
