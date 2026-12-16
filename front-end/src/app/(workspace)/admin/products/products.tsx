"use client";

import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import {
  currency,
  errorMessage,
  integer,
  sellRoom,
  type Page,
  type Product,
  type ProductInput,
} from "@/lib/sell-room";
import {
  Notice,
  PageHeading,
  Pagination,
  ProductName,
  Status,
  StatusSelect,
} from "@/app/(workspace)/_components/page-ui";
import {
  useFilters,
  useResource,
} from "@/app/(workspace)/_components/use-resource";
import { Icon } from "@/app/(workspace)/_components/workspace-icons";

function ProductForm({
  product,
  close,
  onSaved,
}: {
  product?: Product;
  close: () => void;
  onSaved: () => void;
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const codeRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    dialog.showModal();
    codeRef.current?.focus({ preventScroll: true });
    return () => dialog.close();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const input = new FormData(event.currentTarget);
    const values: ProductInput = {
      code: String(input.get("code")),
      name: String(input.get("name")),
      name_km: String(input.get("name_km")),
      unit_cost: String(input.get("unit_cost")),
      selling_price: String(input.get("selling_price")),
      reorder_point: String(input.get("reorder_point")),
    };

    setBusy(true);
    setError("");
    try {
      await sellRoom.saveProduct(values, product?.id);
      onSaved();
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialogRef}
      className="panel product-editor-dialog"
      aria-labelledby="product-form-title"
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) close();
      }}
    >
      <header className="product-editor-heading">
        <h2 id="product-form-title">
          {product ? "Edit product" : "Add product"}
        </h2>
        <button
          type="button"
          className="secondary-button product-editor-close"
          aria-label="Close product form"
          disabled={busy}
          onClick={close}
        >
          <Icon name="x" />
        </button>
      </header>
      <form className="stack-form" onSubmit={submit}>
        <fieldset className="fields-grid" disabled={busy}>
          <label className="field">
            Product code
            <input
              ref={codeRef}
              name="code"
              required
              maxLength={40}
              defaultValue={product?.code}
            />
          </label>
          <label className="field">
            English name
            <input
              name="name"
              required
              maxLength={150}
              defaultValue={product?.name}
            />
          </label>
          <label className="field">
            Khmer name
            <input
              name="name_km"
              lang="km"
              maxLength={150}
              defaultValue={product?.name_km ?? ""}
            />
          </label>
          <label className="field">
            Purchase cost ($)
            <input
              name="unit_cost"
              type="number"
              inputMode="decimal"
              required
              min="0"
              max="9999999999.99"
              step="0.01"
              defaultValue={product?.unit_cost}
            />
          </label>
          <label className="field">
            Selling price ($)
            <input
              name="selling_price"
              type="number"
              inputMode="decimal"
              required
              min="0"
              max="9999999999.99"
              step="0.01"
              defaultValue={product?.selling_price}
            />
          </label>
          <label className="field">
            Re-order point
            <input
              name="reorder_point"
              type="number"
              required
              min="0"
              max="4294967295"
              step="1"
              defaultValue={product?.reorder_point ?? 0}
            />
          </label>
        </fieldset>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <div className="action-list product-editor-actions">
          <button
            className="secondary-button"
            disabled={busy}
            type="button"
            onClick={close}
          >
            Cancel
          </button>
          <button
            className="action-button neutral-action"
            disabled={busy}
            type="submit"
          >
            {busy ? "Saving…" : "Save product"}
          </button>
        </div>
      </form>
    </dialog>
  );
}

export function Products() {
  const filters = useFilters();
  const { data, busy, error, reload } = useResource<Page<Product>>(
    "/admin/products" + filters.query(["q", "status", "page"]),
  );
  const [edit, setEdit] = useState<Product | null>(null);
  const [archive, setArchive] = useState<Product | null>(null);
  const [archiving, setArchiving] = useState(false);
  const [mutationError, setMutationError] = useState("");
  const [message, setMessage] = useState("");
  const adding = filters.get("add") === "1";

  function startAdd() {
    setEdit(null);
    filters.set({ add: "1", page: filters.get("page") });
  }

  function closeForm() {
    setEdit(null);
    if (adding) filters.set({ add: "", page: filters.get("page") });
  }

  async function confirmArchive() {
    if (!archive || archiving) return;
    setArchiving(true);
    setMutationError("");
    try {
      await sellRoom.archiveProduct(archive.id);
      setMessage(archive.name + " archived.");
      setArchive(null);
      reload();
    } catch (cause) {
      setMutationError(errorMessage(cause));
    } finally {
      setArchiving(false);
    }
  }

  return (
    <>
      <PageHeading
        title="Products"
        description="Manage product names, prices, and re-order points."
        action={
          <button
            type="button"
            onClick={startAdd}
            className="action-button neutral-action"
            aria-haspopup="dialog"
          >
            Add product
          </button>
        }
      />
      {(adding || edit) && (
        <ProductForm
          key={edit?.id ?? "new"}
          product={edit ?? undefined}
          close={closeForm}
          onSaved={() => {
            setMessage(edit ? "Product updated." : "Product added.");
            closeForm();
            reload();
          }}
        />
      )}
      {message && (
        <p className="inline-success" role="status">
          {message}
        </p>
      )}
      {archive && (
        <section
          className="panel dashboard-panel content-panel"
          aria-labelledby="archive-heading"
        >
          <h2 id="archive-heading">Archive {archive.name}?</h2>
          <p className="subtext">
            The product will be removed from active inventory and sales. Its
            transaction history stays available.
          </p>
          {mutationError && (
            <p className="form-error" role="alert">
              {mutationError}
            </p>
          )}
          <div className="action-list">
            <button
              className="secondary-button danger-button"
              type="button"
              disabled={archiving}
              onClick={confirmArchive}
            >
              {archiving ? "Archiving…" : "Archive product"}
            </button>
            <button
              className="secondary-button"
              type="button"
              disabled={archiving}
              onClick={() => setArchive(null)}
            >
              Cancel
            </button>
          </div>
        </section>
      )}
      <section className="panel dashboard-panel data-panel product-catalog">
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
        {busy && <Notice message="Loading products…" />}
        {error && <Notice message={error} error retry={reload} />}
        {data && (
          <>
            {data.data.length ? (
              <div
                className="table-scroll"
                role="region"
                aria-label="Product results"
                tabIndex={0}
              >
                <table aria-label="Product catalog">
                  <thead>
                    <tr>
                      <th scope="col">Product</th>
                      <th scope="col" className="numeric">
                        Cost
                      </th>
                      <th scope="col" className="numeric">
                        Price
                      </th>
                      <th scope="col" className="numeric numeric-center">
                        On hand
                      </th>
                      <th scope="col">Status</th>
                      <th scope="col">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.data.map((product) => (
                      <tr key={product.id}>
                        <td>
                          <ProductName product={product} />
                        </td>
                        <td className="numeric">
                          {product.unit_cost === undefined
                            ? "—"
                            : currency.format(Number(product.unit_cost))}
                        </td>
                        <td className="numeric">
                          {currency.format(Number(product.selling_price))}
                        </td>
                        <td className="numeric numeric-center">
                          {integer.format(product.stock_quantity)}
                        </td>
                        <td>
                          {product.is_active === false ? (
                            <span className="status-pill">Archived</span>
                          ) : (
                            <Status status={product.stock_status} />
                          )}
                        </td>
                        <td>
                          {product.is_active !== false && (
                            <div className="action-list">
                              <button
                                type="button"
                                className="secondary-button"
                                aria-label={"Edit " + product.name}
                                aria-haspopup="dialog"
                                onClick={() => setEdit(product)}
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                className="secondary-button"
                                aria-label={"Archive " + product.name}
                                onClick={() => {
                                  setMutationError("");
                                  setArchive(product);
                                  window.scrollTo({ top: 0 });
                                }}
                              >
                                Archive
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="list-empty">No products match these filters.</p>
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
