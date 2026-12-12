"use client";

import { useActionState, useMemo, useRef, useState } from "react";
import { createOrderAction, type NewOrderState } from "@/server/actions/customer-orders";
import { SIZES, type Size } from "@/domain/catalog";
import { cn } from "@/lib/cn";
import { Card, CardHeader } from "@/components/ui/card";
import { FormMessage } from "@/components/ui/form-message";
import { SubmitButton } from "@/components/ui/submit-button";

type Product = { slug: string; name: string; minQty: number; sized: boolean; colors: string[] };
type Color = { slug: string; name: string; hex: string };
type Sizes = Record<Size, number>;
type Item = { key: number; productSlug: string; colorSlug: string; sizes: Sizes; qty: number };

const MAX_ITEMS = 20;
const emptySizes = (): Sizes => Object.fromEntries(SIZES.map((s) => [s, 0])) as Sizes;
const total = (s: Sizes) => Object.values(s).reduce((a, b) => a + b, 0);

export function NewOrderForm({
  products,
  colors,
  defaultAddress,
  initialProduct,
}: {
  products: Product[];
  colors: Color[];
  defaultAddress: string;
  initialProduct?: string;
}) {
  const [state, action] = useActionState(createOrderAction, {} as NewOrderState);
  const nextKey = useRef(1);
  const productBy = useMemo(() => new Map(products.map((p) => [p.slug, p])), [products]);
  const colorBy = useMemo(() => new Map(colors.map((c) => [c.slug, c])), [colors]);

  const makeItem = (slug: string): Item => {
    const p = productBy.get(slug) ?? products[0];
    return { key: nextKey.current++, productSlug: p.slug, colorSlug: p.colors[0], sizes: emptySizes(), qty: 0 };
  };
  const [items, setItems] = useState<Item[]>(() => [makeItem(initialProduct ?? products[0]?.slug)]);

  const update = (key: number, patch: Partial<Item>) => setItems((list) => list.map((it) => (it.key === key ? { ...it, ...patch } : it)));
  const remove = (key: number) => setItems((list) => list.filter((it) => it.key !== key));
  const add = () => {
    const used = new Set(items.map((i) => i.productSlug));
    const next = products.find((p) => !used.has(p.slug)) ?? products[0];
    setItems((list) => [...list, makeItem(next.slug)]);
  };

  const qtyOf = (it: Item) => (productBy.get(it.productSlug)!.sized ? total(it.sizes) : it.qty);
  const problems = items
    .map((it, i) => {
      const p = productBy.get(it.productSlug)!;
      const q = qtyOf(it);
      if (q < 1) return `${i + 1}. ${p.name}: укажите количество`;
      if (q < p.minQty) return `${i + 1}. ${p.name}: минимум ${p.minQty} шт`;
      return null;
    })
    .filter(Boolean) as string[];
  const totalQty = items.reduce((a, it) => a + qtyOf(it), 0);

  const payload = JSON.stringify(
    items.map((it) => {
      const sized = productBy.get(it.productSlug)!.sized;
      return { productSlug: it.productSlug, colorSlug: it.colorSlug, qty: qtyOf(it), sizes: sized ? it.sizes : null };
    }),
  );

  return (
    <form action={action} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
      <input type="hidden" name="items" value={payload} />

      <div className="flex flex-col gap-6">
        {items.map((it, i) => (
          <ItemEditor
            key={it.key}
            index={i}
            item={it}
            products={products}
            product={productBy.get(it.productSlug)!}
            colorBy={colorBy}
            qty={qtyOf(it)}
            removable={items.length > 1}
            onChange={(patch) => update(it.key, patch)}
            onRemove={() => remove(it.key)}
            onPickProduct={(slug) => update(it.key, { ...makeItem(slug), key: it.key })}
          />
        ))}

        <button
          type="button"
          onClick={add}
          disabled={items.length >= MAX_ITEMS}
          className="flex items-center justify-center gap-2 rounded-xl bg-accent p-4 font-semibold text-accent-ink hover:bg-accent/90 disabled:opacity-50"
        >
          <span aria-hidden className="text-lg leading-none">
            +
          </span>{" "}
          Добавить изделие в заказ
        </button>

        <Card>
          <CardHeader title="Доставка и комментарий" />
          <div className="flex flex-col gap-4">
            <label className="label">
              Адрес доставки
              <input name="deliveryAddress" defaultValue={defaultAddress} maxLength={300} placeholder="Город, улица, дом" className="field" />
            </label>
            <label className="label">
              Комментарий для менеджера
              <textarea
                name="comment"
                rows={3}
                maxLength={2000}
                placeholder="Например: логотип на груди слева, вышивка"
                className="field"
              />
            </label>
          </div>
        </Card>
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-20">
        <Card>
          <CardHeader title="Ваш заказ" />
          <ol className="flex flex-col divide-y divide-line">
            {items.map((it, i) => {
              const p = productBy.get(it.productSlug)!;
              const c = colorBy.get(it.colorSlug);
              const q = qtyOf(it);
              return (
                <li key={it.key} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="h-5 w-5 flex-none rounded-full border border-line" style={{ background: c?.hex }} aria-hidden />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">
                      {i + 1}. {p.name}
                    </span>
                    <span className="text-xs text-muted">{c?.name}</span>
                  </span>
                  <span className={cn("whitespace-nowrap font-mono text-sm", q < p.minQty && "text-bad")}>{q} шт</span>
                </li>
              );
            })}
          </ol>
          <div className="mt-3 flex justify-between border-t border-dashed border-line pt-3 font-semibold">
            <span>Всего</span>
            <span className="font-mono">{totalQty} шт</span>
          </div>
          <p className="mt-3 text-xs text-muted">Стоимость, нанесение логотипа и сроки менеджер укажет в коммерческом предложении.</p>
        </Card>
        {problems.length > 0 && (
          <ul className="flex flex-col gap-1 text-xs font-medium text-bad">
            {problems.map((p) => (
              <li key={p}>{p}</li>
            ))}
          </ul>
        )}
        <FormMessage error={state.error} />
        <SubmitButton variant="primary" disabled={problems.length > 0} pendingLabel="Отправляем…">
          Отправить заявку
        </SubmitButton>
      </aside>
    </form>
  );
}

function ItemEditor({
  index,
  item,
  products,
  product,
  colorBy,
  qty,
  removable,
  onChange,
  onRemove,
  onPickProduct,
}: {
  index: number;
  item: Item;
  products: Product[];
  product: Product;
  colorBy: Map<string, Color>;
  qty: number;
  removable: boolean;
  onChange: (patch: Partial<Item>) => void;
  onRemove: () => void;
  onPickProduct: (slug: string) => void;
}) {
  const tooFew = qty > 0 && qty < product.minQty;
  const n = index + 1;

  return (
    <Card aria-label={`Позиция ${n}`}>
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="text-[15px] font-medium">
          <span className="font-mono text-thread">{String(n).padStart(2, "0")}</span> {product.name}
        </h2>
        {removable && (
          <button type="button" onClick={onRemove} className="rounded-lg px-2 py-1 text-xs font-semibold text-bad hover:bg-bad-soft">
            Удалить
          </button>
        )}
      </div>

      <div className="flex flex-col gap-5">
        <label className="label max-w-sm">
          Изделие
          <select
            value={item.productSlug}
            onChange={(e) => onPickProduct(e.target.value)}
            aria-label={`Позиция ${n}, изделие`}
            className="field text-sm text-ink"
          >
            {products.map((p) => (
              <option key={p.slug} value={p.slug}>
                {p.name}
              </option>
            ))}
          </select>
        </label>

        <fieldset>
          <legend className="mb-2 text-xs font-medium text-muted">
            Цвет: <span className="text-ink">{colorBy.get(item.colorSlug)?.name}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {product.colors.map((slug) => {
              const c = colorBy.get(slug);
              return (
                <button
                  type="button"
                  key={slug}
                  onClick={() => onChange({ colorSlug: slug })}
                  title={c?.name}
                  aria-label={c?.name}
                  aria-pressed={slug === item.colorSlug}
                  className={cn(
                    "h-9 w-9 rounded-full border-2 border-line",
                    slug === item.colorSlug && "outline outline-[3px] outline-offset-2 outline-accent",
                  )}
                  style={{ background: c?.hex }}
                />
              );
            })}
          </div>
        </fieldset>

        <div>
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <span className="text-xs font-medium text-muted">Количество · минимум {product.minQty} шт</span>
            <span className={cn("font-mono text-sm font-semibold", tooFew && "text-bad")}>{qty} шт</span>
          </div>
          {product.sized ? (
            <div className="overflow-x-auto">
              <table className="text-center">
                <thead>
                  <tr className="text-xs text-muted">
                    {SIZES.map((s) => (
                      <th key={s} className="px-1 pb-1 font-semibold">
                        {s}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    {SIZES.map((s) => (
                      <td key={s} className="p-1">
                        <input
                          type="number"
                          min={0}
                          inputMode="numeric"
                          aria-label={`Позиция ${n}, размер ${s}`}
                          value={item.sizes[s] || ""}
                          placeholder="0"
                          onChange={(e) => onChange({ sizes: { ...item.sizes, [s]: Math.max(0, Number(e.target.value) || 0) } })}
                          className="field w-16 px-1 text-center"
                        />
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          ) : (
            <input
              type="number"
              min={0}
              aria-label={`Позиция ${n}, количество`}
              value={item.qty || ""}
              placeholder="0"
              onChange={(e) => onChange({ qty: Math.max(0, Number(e.target.value) || 0) })}
              className="field max-w-[160px]"
            />
          )}
          {tooFew && <p className="mt-1.5 text-xs font-medium text-bad">Минимальный заказ для этого изделия: {product.minQty} шт.</p>}
        </div>
      </div>
    </Card>
  );
}
