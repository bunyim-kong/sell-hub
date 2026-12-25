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
import { useResource } from "./use-resource";
import { useTransactionKey } from "./use-transaction-key";
import { Icon } from "./workspace-icons";

type CartLine = { product: Product & { selling_price: string }; quantity: string };
type Availability = Pick<Product, "id" | "stock_quantity" | "selling_price">;
const maxQuantity = 2_147_483_647;

function validQuantity(quantity: number) {
  return Number.isInteger(quantity) && quantity >= 1 && quantity <= maxQuantity;
}

function CartQuantity({
  line,
  maximum,
  onChange,
}: {
  line: CartLine;
  maximum: number;
  onChange: (value: string) => void;
}) {
  const t = useText();
  const { product, quantity } = line;
  const amount = Number(quantity);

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
        disabled={maximum === 0}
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

  const [uncertainSale, setUncertainSale] = useState<string>();
  const ids = new URLSearchParams(cart.map(({ product }) => ["ids[]", String(product.id)]));
  const availability = useResource<{ data: Availability[] }>(
    cart.length ? "/inventory/availability?" + ids : null,
    { live: true },
  );
  const latestById = new Map(availability.data?.data.map((product) => [product.id, product]));
  const lines = cart.map((line) => {
    const latest = availability.data ? latestById.get(line.product.id) : line.product;
    const maximum = Math.min(maxQuantity, latest?.stock_quantity ?? 0);
    const quantity = Number(line.quantity);
    const priceChanged = latest?.selling_price != null && cents(latest.selling_price) !== cents(line.product.selling_price);
    const issue = !latest ? t("This product is no longer available.")
      : latest.selling_price == null ? t("Set a selling price before selling this product.")
      : maximum === 0 ? t("This product is out of stock.")
      : quantity > maximum ? t("Only {count} available.", { count: String(maximum) })
      : priceChanged ? t("The price changed. Remove this item and add it again.")
      : "";
    const total = validQuantity(quantity) ? cents(line.product.selling_price) * BigInt(quantity) : BigInt(0);
    return { line, maximum, issue, total };
  });
  const draft: SaleInput = {
    items: cart.map(({ product, quantity }) => ({
      product_id: product.id,
      quantity: Number(quantity),
      expected_unit_price: product.selling_price,
    })),
    invoice_number: invoice.trim(),
    note: note.trim(),
  };
  const draftKey = JSON.stringify(draft);
  const retrying = uncertainSale === draftKey;
  const ready = retrying || (lines.length > 0 && lines.every(({ line, issue }) => !issue && validQuantity(Number(line.quantity))));
  const total = lines.reduce((sum, line) => sum + line.total, BigInt(0));

  function choose(product: Product) {
    const price = product.selling_price;
    if (price == null) return;
    setCart((current) =>
      current.length >= 100 ||
      current.some((line) => line.product.id === product.id)
        ? current
        : [...current, { product: { ...product, selling_price: price }, quantity: "1" }],
    );
    setError("");
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    setError("");

    try {
      const { data } = await sellRoom.createSale(
        draft,
        transaction.keyFor(draft),
      );
      transaction.clear();
      setUncertainSale(undefined);
      setCart([]);
      setInvoice("");
      setNote("");
      setRevision((value) => value + 1);
      router.replace(salesHref + "/" + encodeURIComponent(data.reference));
    } catch (cause) {
      const changed = cause instanceof ApiError && cause.status === 409;
      const uncertain = !(cause instanceof ApiError) || cause.status >= 500;
      setUncertainSale(uncertain ? draftKey : undefined);
      if (changed) {
        setRevision((value) => value + 1);
        availability.reload();
      }
      setError(uncertain ? t("Couldn’t confirm the sale. Retry to check whether it was recorded.") : t(errorMessage(cause)));
    } finally {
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
                  {lines.map(({ line, maximum, issue, total }) => {
                    const { product } = line;
                    return (
                      <li key={product.id}>
                        <div>
                          <strong>{product.name}</strong>
                          <span className="subtext">
                            {currency.format(Number(product.selling_price))}{" "}
                            {t("each")}
                          </span>
                          {issue && <span className="subtext cart-stock-warning" role="status">{issue}</span>}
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
                          maximum={maximum}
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
                          {displayCents(total)}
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
              formNoValidate={retrying}
            >
              {busy ? t("Recording sale…") : t(retrying ? "Retry sale" : "Confirm sale")}
            </button>
          </form>
        </section>
      </div>
    </>
  );
}
