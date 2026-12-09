'use client';

import { useCallback, useMemo, useState } from 'react';
import type { Product, ProductColor } from '@/data/products';
import { getProductVariationImage } from '@/lib/utils';

export interface SelectionLine {
  key: string;
  color: string;
  hex: string;
  size: string;
  qty: number;
  unitPrice: number;
  originalPrice?: number;
  /** undefined = unknown / untracked */
  stock: number | undefined;
  image: string;
}

const MAX_QTY = 99;

/**
 * Multi-variant selection for one product: any mix of colors and sizes,
 * each with its own quantity. The combo (quantity-tier) discount uses the
 * TOTAL pieces of the product — the same rule the cart applies.
 */
export function useProductSelection({
  product,
  colorsList,
  initialColor,
  initialSize
}: {
  product: Product;
  colorsList: ProductColor[];
  initialColor?: string | null;
  initialSize?: string | null;
}) {
  const variationsSrc = product?.variations;
  const sizesSrc = product?.sizes;
  const tiersSrc = product?.tierDiscounts;
  const basePrice = product?.price;
  const baseStock = product?.stock;

  const variants = useMemo(
    () => (variationsSrc || []).filter((v) => !v.isHidden && (v.colorName || '').trim() !== '' && (v.size || '').trim() !== ''),
    [variationsSrc]
  );

  const keyOf = (color: string, size: string) => `${color.trim().toLowerCase()}|${size}`;

  const lookup = useCallback(
    (color: string, size: string) => variants.find((v) => v.colorName.trim().toLowerCase() === color.trim().toLowerCase() && v.size === size),
    [variants]
  );

  const legacySizes = useMemo(() => (sizesSrc && sizesSrc.length > 0 ? sizesSrc : ['Free Size']), [sizesSrc]);

  /** Sizes offered for a color. */
  const sizesFor = useCallback(
    (color: string): string[] => {
      if (variants.length > 0) {
        return Array.from(new Set(variants.filter((v) => v.colorName.trim().toLowerCase() === color.trim().toLowerCase()).map((v) => v.size)));
      }
      return legacySizes;
    },
    [variants, legacySizes]
  );

  const unitPrice = useCallback(
    (color: string, size: string): number => {
      const v = lookup(color, size);
      return v?.price ?? v?.priceOverride ?? basePrice ?? 0;
    },
    [lookup, basePrice]
  );

  const stockOf = useCallback(
    (color: string, size: string): number | undefined => {
      if (variants.length > 0) return lookup(color, size)?.stock;
      return baseStock ?? 10;
    },
    [variants.length, lookup, baseStock]
  );

  const exists = useCallback(
    (color: string, size: string) => (variants.length > 0 ? Boolean(lookup(color, size)) : colorsList.some((c) => c.name.toLowerCase() === color.toLowerCase()) && legacySizes.includes(size)),
    [variants.length, lookup, colorsList, legacySizes]
  );

  const [selection, setSelection] = useState<Record<string, number>>(() => {
    // 1) A variant named in the URL (?color=&size=).
    if (initialColor && initialSize && exists(initialColor, initialSize) && (stockOf(initialColor, initialSize) ?? 1) > 0) {
      return { [keyOf(initialColor, initialSize)]: 1 };
    }
    // 1b) The colour being shown has exactly one sellable size: pick it, so Buy now works at once.
    if (initialColor && !initialSize) {
      const open = sizesFor(initialColor).filter((sz) => exists(initialColor, sz) && (stockOf(initialColor, sz) ?? 1) > 0);
      if (open.length === 1) return { [keyOf(initialColor, open[0])]: 1 };
    }
    // 2) A product with exactly one sellable option needs no choosing.
    const combos: [string, string][] =
      variants.length > 0
        ? variants.filter((v) => (v.stock ?? 1) > 0).map((v) => [v.colorName, v.size])
        : colorsList.flatMap((c) => legacySizes.map((s): [string, string] => [c.name, s]));
    if (combos.length === 1 && (stockOf(combos[0][0], combos[0][1]) ?? 1) > 0) return { [keyOf(combos[0][0], combos[0][1])]: 1 };
    return {};
  });

  const qtyOf = useCallback((color: string, size: string) => selection[keyOf(color, size)] ?? 0, [selection]);

  const setQty = useCallback(
    (color: string, size: string, qty: number) => {
      const stock = stockOf(color, size);
      const cap = Math.min(MAX_QTY, stock === undefined ? MAX_QTY : Math.max(0, stock));
      const next = Math.max(0, Math.min(cap, Math.floor(qty)));
      setSelection((prev) => {
        const k = keyOf(color, size);
        if (next === 0) {
          if (!(k in prev)) return prev;
          const rest = { ...prev };
          delete rest[k];
          return rest;
        }
        return prev[k] === next ? prev : { ...prev, [k]: next };
      });
    },
    [stockOf]
  );

  const clear = useCallback(() => setSelection({}), []);

  const colorHex = useCallback((color: string) => colorsList.find((c) => c.name.toLowerCase() === color.trim().toLowerCase())?.hex || '#1c1917', [colorsList]);

  const lines: SelectionLine[] = useMemo(() => {
    const out: SelectionLine[] = [];
    for (const [key, qty] of Object.entries(selection)) {
      const [colorKey, ...rest] = key.split('|');
      const size = rest.join('|');
      const color = colorsList.find((c) => c.name.toLowerCase() === colorKey)?.name ?? variants.find((v) => v.colorName.toLowerCase() === colorKey)?.colorName ?? colorKey;
      if (!exists(color, size)) continue;
      const v = lookup(color, size);
      out.push({
        key,
        color,
        hex: colorHex(color),
        size,
        qty,
        unitPrice: unitPrice(color, size),
        originalPrice: v?.originalPrice && v.originalPrice > unitPrice(color, size) ? v.originalPrice : undefined,
        stock: stockOf(color, size),
        image: getProductVariationImage(product, color)
      });
    }
    // Stable, readable order: by color list order, then size order.
    const colorOrder = (c: string) => Math.max(0, colorsList.findIndex((x) => x.name.toLowerCase() === c.toLowerCase()));
    return out.sort((a, b) => colorOrder(a.color) - colorOrder(b.color) || sizesFor(a.color).indexOf(a.size) - sizesFor(b.color).indexOf(b.size));
  }, [selection, colorsList, variants, exists, lookup, unitPrice, stockOf, colorHex, product, sizesFor]);

  const totalQty = lines.reduce((s, l) => s + l.qty, 0);
  const subtotal = lines.reduce((s, l) => s + l.qty * l.unitPrice, 0);

  const tiers = useMemo(
    () => (Array.isArray(tiersSrc) ? [...tiersSrc].filter((t) => t.minQuantity > 0 && t.discountAmount > 0).sort((a, b) => a.minQuantity - b.minQuantity) : []),
    [tiersSrc]
  );
  const activeTier = [...tiers].reverse().find((t) => totalQty >= t.minQuantity) ?? null;
  const nextTier = tiers.find((t) => t.minQuantity > totalQty) ?? null;
  const comboDiscount = activeTier?.discountAmount ?? 0;
  const total = Math.max(0, subtotal - comboDiscount);

  /** Colors that currently have items selected, with their piece counts. */
  const countByColor = useMemo(() => {
    const m = new Map<string, number>();
    for (const l of lines) m.set(l.color.toLowerCase(), (m.get(l.color.toLowerCase()) ?? 0) + l.qty);
    return m;
  }, [lines]);

  /** True when every color/size combo is out of stock. */
  const allSoldOut = colorsList.length > 0 && colorsList.every((c) => sizesFor(c.name).every((sz) => (stockOf(c.name, sz) ?? 1) <= 0));

  return {
    allSoldOut,
    lines,
    totalQty,
    subtotal,
    comboDiscount,
    total,
    activeTier,
    nextTier,
    tiers,
    countByColor,
    qtyOf,
    setQty,
    clear,
    sizesFor,
    unitPrice,
    stockOf
  };
}

export type ProductSelection = ReturnType<typeof useProductSelection>;
