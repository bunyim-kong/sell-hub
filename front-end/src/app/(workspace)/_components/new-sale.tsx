"use client";

import { useText } from "@/app/(workspace)/_components/language";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  ApiError,
  cents,
  currency,
  displayCents,
  errorMessage,
  sellRoom,
  type Product,
  type SaleInput,
} from "@/lib/sell-room";
import { Notice, PageHeading } from "./page-ui";
import { ProductPicker } from "./product-picker";
import { useTransactionKey } from "./use-transaction-key";
import { Icon } from "./workspace-icons";

type CartLine = { product: Product; quantity: string };

function maxSaleQuantity(product: Product) {
  return Math.min(2147483647, product.stock_quantity);
}

function CartQuantity({
  line,
  onChange,
}: {
  line: CartLine;
  onChange: (value: string) => void;
}) {
  const t = useText();
  const { product, quantity } = line;
  const amount = Number(quantity);
  const maximum = maxSaleQuantity(product);

  function step(direction: -1 | 1) {
    const next = Math.min(maximum, Math.max(1, Math.trunc(amount) + direction));
    onChange(String(next));
  }

  return (
    <div className="cart-quantity">
      <button
        type="button"
        aria-label={t("Decrease quantity for {name}", { name: product.name })}
        disabled={amount <= 1 || maximum < 1}
        onClick={() => step(-1)}
      >
        −
      </button>
      <input
        type="number"
        inputMode="numeric"
        min={1}
        max={maximum}
        step={1}
        required
        placeholder="1"
        aria-label={t("Quantity for {name}", { name: product.name })}
        value={quantity}
        onChange={(event) => onChange(event.target.value)}
      />
      <button
        type="button"
        aria-label={t("Increase quantity for {name}", { name: product.name })}
        disabled={amount >= maximum || maximum < 1}
        onClick={() => step(1)}
      >
        +
      </button>
    </div>
  );
}

export function NewSale({ salesHref = "/sales" }: { salesHref?: string }) {
  const t = useText();
  const router = useRouter();
  const transaction = useTransactionKey();
  const [cart, setCart] = useState<CartLine[]>([]);
  const [invoice, setInvoice] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);

  function valid(line: CartLine) {
    const quantity = Number(line.quantity);
    return (
      Number.isInteger(quantity) &&
      quantity > 0 &&
      quantity <= maxSaleQuantity(line.product)
    );
  }

  function lineTotal(line: CartLine) {
    return valid(line)
      ? cents(line.product.selling_price) * BigInt(Number(line.quantity))
      : BigInt(0);
  }

  const total = cart.reduce((sum, line) => sum + lineTotal(line), BigInt(0));
  const ready = cart.length > 0 && cart.every(valid);

  function choose(product: Product) {
    setCart((current) =>
      current.length >= 100 ||
      current.some((line) => line.product.id === product.id)
        ? current
        : [...current, { product, quantity: "1" }],
    );
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");

    const draft: SaleInput = {
      items: cart.map(({ product, quantity }) => ({
        product_id: product.id,
        quantity: Number(quantity),
        expected_unit_price: product.selling_price,
      })),
      invoice_number: invoice.trim(),
      note: note.trim(),
    };

    try {
      const { data } = await sellRoom.createSale(
        draft,
        transaction.keyFor(draft),
      );
      router.replace(salesHref + "/" + encodeURIComponent(data.reference));
    } catch (cause) {
      const changed = cause instanceof ApiError && cause.status === 409;
      if (changed) setRevision(revision + 1);
      setError(
        t(errorMessage(cause)) +
          (changed
            ? " " +
              t(
                "Remove the affected item and add it again to use its current price and stock.",
              )
            : ""),
      );
      setBusy(false);
    }
  }

  return (
    <>
      <PageHeading
        title="New sale"
        description="Select products and confirm the sale."
      />
      <div className="workflow-grid">
        <ProductPicker
          key={revision}
          onChoose={choose}
          disabled={busy || cart.length >= 100}
          blocked={cart.map((line) => line.product.id)}
        />
        <section className="panel dashboard-panel" aria-labelledby="cart-title">
          <h2 id="cart-title">{t("Current sale")}</h2>
          <form className="stack-form" onSubmit={submit}>
            <fieldset className="stack-form" disabled={busy}>
              {cart.length ? (
                <ul className="cart-list">
                  {cart.map((line) => {
                    const { product } = line;
                    return (
                      <li key={product.id}>
                        <div>
                          <strong>{product.name}</strong>
                          <span className="subtext">
                            {currency.format(Number(product.selling_price))}{" "}
                            {t("each")}
                          </span>
                        </div>
                        <button
                          className="plain-button cart-remove"
                          type="button"
                          aria-label={t("Remove {name}", {
                            name: product.name,
                          })}
                          onClick={() =>
                            setCart((current) =>
                              current.filter(
                                (item) => item.product.id !== product.id,
                              ),
                            )
                          }
                        >
                          <Icon name="x" />
                        </button>
                        <CartQuantity
                          line={line}
                          onChange={(quantity) => {
                            setCart((current) =>
                              current.map((item) =>
                                item.product.id === product.id
                                  ? { ...item, quantity }
                                  : item,
                              ),
                            );
                          }}
                        />
                        <strong className="cart-total">
                          {displayCents(lineTotal(line))}
                        </strong>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="list-empty">
                  {t("Add products to start a sale.")}
                </p>
              )}
              <label className="field">
                {t("Invoice number (optional)")}
                <input
                  value={invoice}
                  maxLength={60}
                  placeholder="INV-001"
                  onChange={(event) => setInvoice(event.target.value)}
                />
              </label>
              <label className="field">
                {t("Note (optional)")}
                <textarea
                  rows={2}
                  value={note}
                  maxLength={500}
                  placeholder={t("Add a note")}
                  onChange={(event) => setNote(event.target.value)}
                />
              </label>
            </fieldset>
            <dl className="summary-list">
              <div>
                <dt>{t("Total")}</dt>
                <dd>{displayCents(total)}</dd>
              </div>
            </dl>
            {error && <Notice message={error} error />}
            <button
              className="action-button neutral-action"
              disabled={!ready || busy}
              type="submit"
            >
              {busy ? t("Recording sale…") : t("Confirm sale")}
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
