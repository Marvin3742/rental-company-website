import { useEffect, useState } from "react";
import {
  listAdminPackages,
  createPackage,
  patchPackage,
  deletePackage,
  listProducts,
  uploadInventoryImage,
} from "../../lib/admin";
import { compressToWebp } from "../../lib/image";
import { formatCents } from "../../lib/format";
import {
  PACKAGE_DISCOUNT_OPTIONS,
  DEFAULT_PACKAGE_DISCOUNT,
  packageRegularCents,
  discountedPackageCents,
  packageIncludes,
} from "../../lib/packagePricing";

const BLANK = {
  name: "",
  discount: String(DEFAULT_PACKAGE_DISCOUNT), // a % from PACKAGE_DISCOUNT_OPTIONS, or "custom"
  price: "", // custom price ($), used only when discount is "custom"
  image: "",
  badge: "",
  tagline: "",
  active: true,
  items: [],
  sortOrder: "0",
};

const formFromPkg = (pkg) => ({
  name: pkg.name,
  discount: pkg.discountPct == null ? "custom" : String(pkg.discountPct),
  price: (pkg.customPriceCents / 100).toString(),
  image: pkg.image || "",
  badge: pkg.badge || "",
  tagline: pkg.tagline || "",
  active: pkg.active,
  items: (pkg.items || []).map((it) => ({ productId: it.productId, quantity: String(it.quantity) })),
  sortOrder: String(pkg.sortOrder ?? 0),
});

const toPayload = (form) => ({
  name: form.name,
  discountPct: form.discount === "custom" ? null : Number(form.discount),
  ...(form.discount === "custom" ? { priceCents: Math.round(parseFloat(form.price || "0") * 100) } : {}),
  image: form.image || null,
  badge: form.badge || null,
  tagline: form.tagline || null,
  items: form.items
    .filter((it) => it.productId && Number(it.quantity) > 0)
    .map((it) => ({ productId: it.productId, quantity: parseInt(it.quantity, 10) })),
  sortOrder: parseInt(form.sortOrder, 10) || 0,
});

export default function PackagesPanel() {
  const [packages, setPackages] = useState(null);
  const [products, setProducts] = useState([]);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([listAdminPackages(), listProducts()])
      .then(([pkgs, prods]) => {
        setPackages(pkgs);
        setProducts(prods);
      })
      .catch((e) => setError(e.message));
  }, []);

  return (
    <section className="admin-panel">
      <h2 className="admin-panel__title">Packages</h2>
      <p className="admin-muted">
        Create and edit the bundles shown on the site. The bill-of-materials controls what each
        package reserves — that&apos;s what the availability check uses.
      </p>
      {error && <p className="admin-error">{error}</p>}

      {packages === null && !error ? (
        <p className="admin-muted">Loading…</p>
      ) : (
        <>
          <AddPackage
            products={products}
            onCreated={(p) => setPackages((list) => [p, ...(list ?? [])])}
          />
          <div className="admin-pkg-list">
            {(packages ?? []).map((p) => (
              <PackageEditor
                key={p.id}
                pkg={p}
                products={products}
                onSaved={(u) => setPackages((list) => list.map((x) => (x.id === u.id ? u : x)))}
                onRemoved={(id) => setPackages((list) => list.filter((x) => x.id !== id))}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
}

// Single-image upload for a package (compress → Blob → set URL).
function PackageImage({ value, onChange, nameHint }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const pick = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setBusy(true);
    setErr(null);
    try {
      const blob = await compressToWebp(file);
      const { url } = await uploadInventoryImage(blob, nameHint);
      onChange(url);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="admin-images">
      <div className="admin-images__grid">
        {value && (
          <figure className="admin-images__item">
            <img src={value} alt="" />
            <button
              type="button"
              className="admin-images__remove"
              onClick={() => onChange("")}
              aria-label="Remove photo"
            >
              <svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true" focusable="false">
                <path d="M3.5 3.5l9 9M12.5 3.5l-9 9" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
              </svg>
            </button>
          </figure>
        )}
        <label className={`admin-images__add ${busy ? "is-busy" : ""}`}>
          {busy ? "Uploading…" : value ? "Replace" : "+ Add photo"}
          <input type="file" accept="image/*" hidden disabled={busy} onChange={pick} />
        </label>
      </div>
      {err && <span className="admin-error">{err}</span>}
    </div>
  );
}

/** The form's items as the pricing helpers expect them: valid rows only, the
 * same product merged (as the server does), each with its current product. */
function pricedItems(formItems, products) {
  const productById = new Map(products.map((p) => [p.id, p]));
  const qtyById = new Map();
  for (const it of formItems) {
    const qty = parseInt(it.quantity, 10);
    if (!it.productId || !(qty > 0) || !productById.has(it.productId)) continue;
    qtyById.set(it.productId, (qtyById.get(it.productId) ?? 0) + qty);
  }
  return [...qtyById].map(([id, quantity]) => ({ quantity, product: productById.get(id) }));
}

// Live preview of what the card will show, worked out the same way as the site.
function PackagePreview({ form, products }) {
  const items = pricedItems(form.items, products);
  const regular = packageRegularCents(items);
  const custom = form.discount === "custom";
  const pct = Number(form.discount);
  const price = custom ? Math.round(parseFloat(form.price || "0") * 100) : discountedPackageCents(regular, pct);
  const lines = packageIncludes({ items });

  return (
    <div className="admin-pkg__preview">
      <span className="admin-pkg__preview-title">On the package card</span>
      {lines.length > 0 ? (
        <ul>
          {lines.map((l) => (
            <li key={l}>{l}</li>
          ))}
        </ul>
      ) : (
        <p className="admin-muted">Add items below — each one is listed here.</p>
      )}
      <p className="admin-pkg__preview-price">
        Items at regular prices {formatCents(regular)}
        {custom ? " · custom price " : pct > 0 ? ` · ${pct}% off, nearest $5 → ` : " · no discount → "}
        <strong>{formatCents(price)}</strong>
      </p>
    </div>
  );
}

// Shared fields for both the add form and the per-package editor.
function PackageFields({ form, setForm, products }) {
  const set = (k) => (e) => setForm((s) => ({ ...s, [k]: e.target.value }));
  const setItem = (i, k, v) =>
    setForm((s) => ({ ...s, items: s.items.map((it, idx) => (idx === i ? { ...it, [k]: v } : it)) }));
  const addRow = () => setForm((s) => ({ ...s, items: [...s.items, { productId: "", quantity: "1" }] }));
  const removeRow = (i) => setForm((s) => ({ ...s, items: s.items.filter((_, idx) => idx !== i) }));
  // Switching to a custom price starts from the current price, not a blank field.
  const setDiscount = (e) => {
    const discount = e.target.value;
    setForm((s) => {
      if (discount !== "custom" || s.discount === "custom") return { ...s, discount };
      const current = discountedPackageCents(packageRegularCents(pricedItems(s.items, products)), Number(s.discount));
      return { ...s, discount, price: (current / 100).toString() };
    });
  };

  return (
    <div className="admin-pkg__fields">
      <div className="admin-pkg__grid">
        <label>
          Name
          <input value={form.name} onChange={set("name")} required />
        </label>
        <label>
          Discount
          <select value={form.discount} onChange={setDiscount}>
            {PACKAGE_DISCOUNT_OPTIONS.map((pct) => (
              <option key={pct} value={String(pct)}>
                {pct === 0 ? "No discount" : `${pct}% off the items`}
              </option>
            ))}
            <option value="custom">Custom price</option>
          </select>
        </label>
        {form.discount === "custom" && (
          <label>
            Custom price ($)
            <input type="number" min="0" step="0.01" value={form.price} onChange={set("price")} required />
          </label>
        )}
        <label>
          Badge (optional)
          <input value={form.badge} onChange={set("badge")} placeholder="e.g. Most popular" />
        </label>
        <label>
          Tagline (optional)
          <input value={form.tagline} onChange={set("tagline")} />
        </label>
        <label>
          Order
          <input type="number" step="1" value={form.sortOrder} onChange={set("sortOrder")} />
        </label>
      </div>

      <div className="admin-pkg__field">
        <span>Photo</span>
        <PackageImage
          value={form.image}
          nameHint={form.name}
          onChange={(url) => setForm((s) => ({ ...s, image: url }))}
        />
      </div>

      <div className="admin-pkg__field">
        <span>Items in this package (sets the price, the card&apos;s list and what gets reserved)</span>
        <div className="admin-pkg__bom">
          {form.items.length === 0 && (
            <p className="admin-muted">No items yet — add the products this package includes.</p>
          )}
          {form.items.map((it, i) => (
            <div className="admin-pkg__bom-row" key={i}>
              <select value={it.productId} onChange={(e) => setItem(i, "productId", e.target.value)}>
                <option value="">Select item…</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="1"
                step="1"
                value={it.quantity}
                onChange={(e) => setItem(i, "quantity", e.target.value)}
                aria-label="Quantity"
              />
              <button type="button" className="admin-btn admin-btn--ghost" onClick={() => removeRow(i)}>
                Remove
              </button>
            </div>
          ))}
          <button type="button" className="admin-btn" onClick={addRow}>
            + Add item
          </button>
        </div>
      </div>

      <PackagePreview form={form} products={products} />
    </div>
  );
}

function AddPackage({ products, onCreated }) {
  const [form, setForm] = useState(BLANK);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErr(null);
    try {
      const created = await createPackage(toPayload(form));
      onCreated(created);
      setForm(BLANK);
    } catch (e2) {
      setErr(e2.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className="admin-additem" onSubmit={submit}>
      <h3 className="admin-additem__title">Add a package</h3>
      <PackageFields form={form} setForm={setForm} products={products} />
      {err && <p className="admin-error">{err}</p>}
      <button type="submit" className="admin-btn admin-btn--primary" disabled={busy}>
        {busy ? "Adding…" : "Add package"}
      </button>
    </form>
  );
}

function PackageEditor({ pkg, products, onSaved, onRemoved }) {
  const [form, setForm] = useState(() => formFromPkg(pkg));
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [err, setErr] = useState(null);

  const save = async () => {
    setBusy(true);
    setErr(null);
    setSaved(false);
    try {
      const updated = await patchPackage({ id: pkg.id, active: form.active, ...toPayload(form) });
      onSaved(updated);
      setForm(formFromPkg(updated));
      setSaved(true);
    } catch (e) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirm(`Delete "${pkg.name}"? This can't be undone.`)) return;
    setBusy(true);
    setErr(null);
    try {
      await deletePackage(pkg.id);
      onRemoved(pkg.id);
    } catch (e) {
      setErr(e.message);
      setBusy(false);
    }
  };

  return (
    <article className="admin-pkg">
      <div className="admin-pkg__head">
        <h3>{pkg.name}</h3>
        <label className="admin-pkg__active">
          <input
            type="checkbox"
            checked={form.active}
            onChange={(e) => setForm((s) => ({ ...s, active: e.target.checked }))}
          />
          Active
        </label>
      </div>
      <PackageFields form={form} setForm={setForm} products={products} />
      {err && <p className="admin-error">{err}</p>}
      <div className="admin-row-actions">
        <button type="button" className="admin-btn admin-btn--primary" disabled={busy} onClick={save}>
          {busy ? "Saving…" : saved ? "Saved" : "Save"}
        </button>
        <button type="button" className="admin-btn admin-btn--danger" disabled={busy} onClick={remove}>
          Delete
        </button>
      </div>
    </article>
  );
}
