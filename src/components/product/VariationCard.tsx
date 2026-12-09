'use client';

import React from 'react';
import { SmartImage } from '@/components/ui/SmartImage';
import { ShoppingBag, Maximize2, Plus, Minus, Trash2 } from 'lucide-react';
import { Product } from '@/data/products';
import { formatCurrency } from '@/lib/utils';
import { useCart } from '@/context/CartContext';

export interface VariationDisplayItem {
  id: string;
  code: string;
  colorName: string;
  colorHex?: string;
  shortDetails?: string;
  size: string;
  price: number;
  originalPrice?: number;
  stock: number;
  imageUrl: string;
}

interface VariationCardProps {
  item: VariationDisplayItem;
  product: Product;
  isSelected?: boolean;
  onSelect?: (item: VariationDisplayItem) => void;
  onAddToCart: (item: VariationDisplayItem) => void;
  onOpenZoom: (item: VariationDisplayItem) => void;
}

export function VariationCard({
  item,
  product,
  isSelected,
  onSelect,
  onAddToCart,
  onOpenZoom,
}: VariationCardProps) {
  const { cart, updateQuantity, removeFromCart } = useCart();

  const isOut = item.stock <= 0;

  // Find if this variation is already in the user's cart
  const cartItem = cart?.find(
    (c) =>
      c.product?.id === product.id &&
      c.selectedColor?.toLowerCase() === item.colorName.toLowerCase() &&
      (c.selectedSize || 'Free Size').toLowerCase() === (item.size || 'Free Size').toLowerCase()
  );

  const cartQuantity = cartItem ? cartItem.quantity : 0;

  const hasSize = Boolean(item.size) && !/free/i.test(item.size);
  const manySizes = new Set((product.variations || []).filter((v) => !v.isHidden).map((v) => v.size)).size > 1;
  const low = !isOut && item.stock <= 5;

  return (
    <div
      onClick={() => onSelect?.(item)}
      className={`group flex cursor-pointer flex-col rounded-[6px] border bg-white p-1.5 transition-all duration-300 ${
        isSelected
          ? 'border-[#C99A2E] shadow-[0_14px_30px_-18px_rgba(43,33,18,0.55)]'
          : 'border-[#E6D9AE] hover:border-[#C99A2E] hover:shadow-[0_14px_30px_-20px_rgba(43,33,18,0.5)]'
      } ${isOut ? 'opacity-75' : ''}`}
    >
      {/* Photo, framed */}
      <div className="relative aspect-square overflow-hidden rounded-[3px] border border-[#E6D9AE] bg-[#FBF6E9] p-1.5">
        <div className="relative h-full w-full overflow-hidden ring-1 ring-[#E0B04A]/40">
          <SmartImage
            src={item.imageUrl}
            alt={`${product.name} - ${item.colorName}`}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 768px) 33vw, (max-width: 1024px) 25vw, 20vw"
            className="object-cover transition-transform duration-500 group-hover:scale-105"
          />
        </div>

        {isSelected && (
          <span className="absolute left-3 top-3 z-10 rounded-full bg-[#2B2112] px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#F4DE9A]">
            Selected
          </span>
        )}
        {isOut && (
          <span className="absolute left-3 top-3 z-10 rounded-full bg-white/95 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-[#2B2112]">
            Sold out
          </span>
        )}

        <button
          onClick={(e) => {
            e.stopPropagation();
            onOpenZoom(item);
          }}
          className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#2B2112] shadow-sm backdrop-blur-sm transition-transform active:scale-90"
          title="Zoom"
          aria-label="Zoom variation image"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Details */}
      <div className="flex flex-1 flex-col px-1.5 pb-1 pt-3">
        <h3 className={`flex items-center gap-2 font-serif text-[15px] font-semibold leading-tight ${isSelected ? 'text-[#8A6510]' : 'text-[#2B2112]'}`}>
          {item.colorHex && (
            <span className="h-3 w-3 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: item.colorHex }} aria-hidden />
          )}
          <span className="truncate">{item.colorName}</span>
        </h3>
        <p className="mt-1 flex items-baseline gap-2">
          <span className="font-serif text-[17px] font-semibold text-[#8A6510]">{formatCurrency(item.price)}</span>
          {hasSize && manySizes && <span className="truncate text-[11px] text-[#2B2112]/50">{item.size}</span>}
        </p>
        {low && <p className="mt-1.5 text-[11px] font-medium text-[#8A6510]">Only {item.stock} left</p>}

        <div onClick={(e) => e.stopPropagation()} className="mt-3">
          {cartQuantity > 0 ? (
            <div className="flex h-10 items-center justify-between rounded-full border border-[#E0B04A]/70 bg-[#FBF3DF] px-1.5">
              <button
                type="button"
                onClick={() => {
                  if (cartQuantity <= 1) removeFromCart(product.id, item.colorName, item.size);
                  else updateQuantity(product.id, item.colorName, item.size, cartQuantity - 1);
                }}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-[#2B2112] transition-colors hover:bg-[#2B2112] hover:text-[#F4DE9A] active:scale-90"
                aria-label={cartQuantity === 1 ? 'Remove from cart' : 'Decrease quantity'}
              >
                {cartQuantity === 1 ? <Trash2 className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
              </button>
              <span className="font-serif text-[16px] font-semibold tabular-nums text-[#2B2112]">{cartQuantity}</span>
              <button
                type="button"
                onClick={() => {
                  if (cartQuantity < item.stock) updateQuantity(product.id, item.colorName, item.size, cartQuantity + 1);
                }}
                disabled={cartQuantity >= item.stock}
                className="flex h-8 w-8 items-center justify-center rounded-full bg-[#2B2112] text-[#F4DE9A] transition-colors active:scale-90 disabled:opacity-40"
                aria-label="Increase quantity"
              >
                <Plus className="h-3.5 w-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => onAddToCart(item)}
              disabled={isOut}
              className={`flex h-10 w-full items-center justify-center gap-2 rounded-full text-[11px] font-semibold uppercase tracking-[0.16em] transition-colors active:scale-[0.98] ${
                isOut
                  ? 'cursor-not-allowed bg-[#EFE9DA] text-[#2B2112]/40'
                  : 'cursor-pointer bg-[#2B2112] text-[#F4DE9A] hover:bg-[#3F3016]'
              }`}
              aria-label="Add to cart"
            >
              <ShoppingBag className="h-4 w-4" strokeWidth={1.75} />
              {isOut ? 'Sold out' : 'Add to cart'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
