'use client';

import React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { SmartImage } from '@/components/ui/SmartImage';
import { Heart, ShoppingBag, ArrowRight, Truck, Gift } from 'lucide-react';
import { Product, type ProductColor } from '@/data/products';
import { useCart } from '@/context/CartContext';
import { useAnalytics } from '@/context/AnalyticsContext';
import { useToast } from '@/components/ui/Toast';
import { AuthModal } from '@/components/ui/AuthModal';
import { toBengaliNumber, hasComboOffer } from '@/lib/utils';

interface ProductCardProps {
  product: Product;
  /** Pre-select a color (e.g. deep-linking from search results). */
  selectedColor?: string;
}

const FALLBACK_IMAGE =
  'https://images.unsplash.com/photo-1583391733956-6c78276477e2?auto=format&fit=crop&w=1000&q=80';

/** Map a color onto the flat image list: explicit index first, then its own gallery. */
function resolveImageIndex(color: ProductColor | null, images: string[]): number {
  if (!color) return 0;
  if (typeof color.imageIndex === 'number' && images[color.imageIndex]) {
    return color.imageIndex;
  }
  if (color.images?.length && images.includes(color.images[0])) {
    return images.indexOf(color.images[0]);
  }
  return 0;
}

export function ProductCard({ product, selectedColor }: ProductCardProps) {
  const router = useRouter();
  const { addToCart, toggleWishlist, isInWishlist, isAuthenticated } = useCart();
  const { trackEvent } = useAnalytics();
  const { showToast } = useToast();
  const isWishlisted = isInWishlist(product?.id);

  const sizesList = product?.sizes && product.sizes.length > 0 ? product.sizes : ['Free Size'];
  // A product with a combo (quantity-tier) offer never advertises free delivery.
  const freeDeliveryQty = hasComboOffer(product) ? 0 : Number(product?.freeDeliveryQuantity) || 0;

  // Active combo tier discounts (sorted by minQuantity ascending)
  const sortedTierDiscounts = React.useMemo(() => {
    if (!product?.tierDiscounts || !Array.isArray(product.tierDiscounts)) return [];
    return [...product.tierDiscounts]
      .filter((t) => Number(t.minQuantity) > 0 && Number(t.discountAmount) > 0)
      .sort((a, b) => Number(a.minQuantity) - Number(b.minQuantity));
  }, [product?.tierDiscounts]);

  // Find color object if matched or selected
  const initialColorObj = React.useMemo(() => {
    if (!product?.colors || product.colors.length === 0) return null;
    if (selectedColor) {
      const match = product.colors.find(
        (c) => c.name.toLowerCase() === selectedColor.toLowerCase()
      );
      if (match) return match;
    }
    return product.colors[0];
  }, [product, selectedColor]);

  const [activeColor, setActiveColor] = React.useState(initialColorObj);
  const [activeImageIndex, setActiveImageIndex] = React.useState<number>(() =>
    resolveImageIndex(initialColorObj, product?.images ?? [])
  );

  // Derived-state adjustment during render (no effect → no cascading renders):
  // when the incoming color changes — new product object or a deep-linked
  // selectedColor — re-sync the local selections from it.
  const [lastInitialColor, setLastInitialColor] = React.useState(initialColorObj);
  if (initialColorObj && lastInitialColor !== initialColorObj) {
    setLastInitialColor(initialColorObj);
    setActiveColor(initialColorObj);
    setActiveImageIndex(resolveImageIndex(initialColorObj, product?.images ?? []));
  }

  const currentImage = product?.images[activeImageIndex] || product?.images[0] || FALLBACK_IMAGE;

  const productUrl = activeColor
    ? `/product/${product?.slug}?color=${encodeURIComponent(activeColor.name)}`
    : `/product/${product?.slug}`;

  // Stock for the active color: variation matrix first (excluding hidden), then the flat product stock.
  const activeColorStock = activeColor && product?.variations?.length
    ? product.variations
      .filter((v) => !v.isHidden && v.colorName === activeColor.name)
      .reduce((sum, v) => sum + (v.stock ?? 0), 0)
    : (product?.stock ?? 10);
  const isSoldOut = activeColorStock <= 0;

  // Active variation resolution (first non-hidden variation for active color)
  const activeVariation = React.useMemo(() => {
    if (!product) return null;
    const visibleVars = (product.variations || []).filter((v) => !v.isHidden);
    if (visibleVars.length === 0) return null;

    if (activeColor) {
      const match = visibleVars.find(
        (v) => v.colorName.toLowerCase() === activeColor.name.toLowerCase()
      );
      if (match) return match;
    }
    return visibleVars[0];
  }, [product, activeColor]);

  // Derived price, original price, and discount percentage based on active variation
  const { currentPrice, currentOriginalPrice, discountPct } = React.useMemo(() => {
    if (!product) return { currentPrice: 0, currentOriginalPrice: 0, discountPct: 0 };

    const basePrice = product.price || 0;
    const baseOriginalPrice = product.originalPrice || 0;

    const price = activeVariation
      ? (activeVariation.price ?? activeVariation.priceOverride ?? basePrice)
      : basePrice;

    const originalPrice = activeVariation
      ? (activeVariation.originalPrice ?? baseOriginalPrice)
      : baseOriginalPrice;

    const pct =
      originalPrice > price && price > 0
        ? Math.round(((originalPrice - price) / originalPrice) * 100)
        : 0;

    return {
      currentPrice: price,
      currentOriginalPrice: originalPrice,
      discountPct: pct,
    };
  }, [product, activeVariation]);

  // Local state for Wishlist Toast, Auth Modal, and login forms
  const [showWishlistToast, setShowWishlistToast] = React.useState(false);
  const [wishlistToastText, setWishlistToastText] = React.useState('');
  const [showAuthModal, setShowAuthModal] = React.useState(false);

  // Auto-hide toast timer
  React.useEffect(() => {
    if (!showWishlistToast) return;
    const timer = setTimeout(() => {
      setShowWishlistToast(false);
    }, 2500);
    return () => clearTimeout(timer);
  }, [showWishlistToast]);

  const handleWishlistClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    // Check if user is authenticated
    if (!isAuthenticated) {
      setShowAuthModal(true);
      return;
    }

    // Toggle wishlist item
    toggleWishlist(product);
    const nextState = !isWishlisted;
    setWishlistToastText(nextState ? 'Added to Wishlist' : 'Removed from Wishlist');
    setShowWishlistToast(true);
  };

  const handleAddToCartClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isSoldOut) {
      showToast({
        type: 'info',
        title: 'Sold Out',
        subtitle: 'This variation is sold out.'
      });
      return;
    }

    const defaultSize = activeVariation?.size || sizesList[0] || 'Free Size';
    addToCart(product, activeColor?.name || activeVariation?.colorName || '', defaultSize, 1);

    trackEvent('add_to_cart', {
      content_ids: [product.id],
      content_name: product.name,
      value: currentPrice,
      currency: 'BDT'
    });

    showToast({
      type: 'cart',
      title: 'Added to cart',
      subtitle: `${product.name}${activeColor?.name ? ` · ${activeColor.name}` : ''}`,
      image: currentImage,
      price: currentPrice,
      actionLink: "/cart",
      actionText: "View cart"
    });
  };

  /** Buy Now — skips the cart, goes straight to checkout with only this item. */
  const handleBuyNow = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (isSoldOut) {
      showToast({ type: 'info', title: 'Sold Out', subtitle: 'This variation is sold out.' });
      return;
    }

    const color = activeColor?.name || activeVariation?.colorName || '';
    const size = activeVariation?.size || sizesList[0] || 'Free Size';
    const params = new URLSearchParams({
      buyNow: product.id,
      color,
      size,
      qty: '1',
    });
    router.push(`/checkout?${params.toString()}`);
  };

  return (
    <>
      <article className="group relative flex h-full w-full min-w-0 flex-col rounded-[4px] border border-[#E6D9AE] bg-white p-1 sm:p-1.5 transition-all duration-300 hover:border-[#C99A2E] hover:shadow-[0_16px_36px_-22px_rgba(43,33,18,0.5)]">
        {/* Portrait photo, 4:5 — the way luxury fashion houses frame a garment */}
        <div className="relative aspect-square w-full overflow-hidden border border-[#E6D9AE] bg-[#FBF6E9] p-1.5 sm:p-2">
          <Link href={productUrl} className="relative block h-full w-full overflow-hidden bg-[#F3ECDA] ring-1 ring-[#E0B04A]/40" aria-label={product?.name}>
            <SmartImage
              src={currentImage}
              alt={product?.name}
              fill
              sizes="(max-width: 640px) 64vw, (max-width: 1024px) 31vw, 20vw"
              className={`object-cover transition-transform duration-[900ms] ease-out group-hover:scale-[1.04] ${isSoldOut ? 'opacity-60 saturate-50' : ''}`}
            />
          </Link>

          {/* Status: tiny tracked caps, no box shouting */}
          <div className="pointer-events-none absolute left-2.5 top-2.5 z-10 sm:left-3.5 sm:top-3.5 flex flex-col items-start gap-1">
            {isSoldOut ? (
              <span className="bg-white/90 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.22em] text-[#2B2112]">Sold out</span>
            ) : discountPct > 0 ? (
              <span className="bg-[#2B2112] px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.2em] text-[#F4DE9A]">-{discountPct}%</span>
            ) : product?.isBestSeller ? (
              <span className="bg-white/90 px-2 py-1 text-[9px] font-semibold uppercase tracking-[0.22em] text-[#8A6510]">Best seller</span>
            ) : null}
          </div>

          <button
            type="button"
            onClick={handleWishlistClick}
            className="absolute right-2 top-2 z-20 sm:right-3 sm:top-3 flex h-10 w-10 cursor-pointer items-center justify-center text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.55)] transition-transform duration-200 active:scale-90"
            aria-label={isWishlisted ? 'Remove from wishlist' : 'Add to wishlist'}
          >
            <Heart className={`h-5 w-5 transition-transform duration-200 ${isWishlisted ? 'scale-110 fill-[#E0B04A] text-[#E0B04A]' : ''}`} strokeWidth={1.6} />
          </button>
        </div>

        {/* Details sit straight on the page: no box, no border, left-aligned */}
        <div className="flex flex-1 flex-col px-1 pb-0.5 pt-2 sm:px-1.5 sm:pb-1 sm:pt-3">
          <Link href={productUrl} className="block">
            <h3 className="line-clamp-1 font-serif text-[13px] leading-snug text-[#2B2112] transition-colors group-hover:text-[#8A6510] sm:text-base">
              {product?.name}
            </h3>
          </Link>

          <div className="mt-0.5 flex flex-wrap items-baseline gap-x-2 sm:mt-1">
            <span className="text-[14px] sm:text-[15px] font-semibold tracking-tight text-[#2B2112]">৳{currentPrice}</span>
            {currentOriginalPrice > currentPrice && (
              <span className="text-xs text-[#2B2112]/40 line-through">৳{currentOriginalPrice}</span>
            )}
          </div>

          {/* One line of every colour: swipe sideways when there are more than fit */}
          {product?.colors && product.colors.length > 1 && (
            <div className="no-scrollbar -mx-1 mt-1.5 flex h-5 sm:mt-2.5 sm:h-6 flex-nowrap items-center gap-2 overflow-x-auto px-1.5 sm:gap-2.5 [mask-image:linear-gradient(to_right,#000_calc(100%-14px),transparent)]" role="group" aria-label="Available colors">
              {product.colors.map((color) => {
                const isSelected = activeColor?.name === color.name;
                return (
                  <button
                    key={color.name}
                    type="button"
                    onClick={() => {
                      setActiveColor(color);
                      const images = product.images ?? [];
                      if (typeof color.imageIndex === 'number' && images[color.imageIndex]) {
                        setActiveImageIndex(color.imageIndex);
                      } else if (color.images?.length && images.includes(color.images[0])) {
                        setActiveImageIndex(images.indexOf(color.images[0]));
                      }
                    }}
                    aria-label={`Color: ${color.name}`}
                    aria-pressed={isSelected}
                    className={`relative h-3 w-3 shrink-0 cursor-pointer rounded-full sm:h-3.5 sm:w-3.5 transition-all duration-200 after:absolute after:-inset-1.5 after:rounded-full after:content-[''] active:scale-95 ${
                      isSelected ? 'ring-1 ring-[#2B2112] ring-offset-2' : 'ring-1 ring-black/15 hover:scale-110'
                    }`}
                    style={{ backgroundColor: color.hex }}
                    title={color.name}
                  />
                );
              })}
            </div>
          )}

          {/* Offers: one quiet gold line each */}
          {freeDeliveryQty > 0 && (
            <p className="mt-1.5 flex items-start gap-1.5 text-[10px] sm:mt-2 sm:text-[11px] font-medium leading-snug text-emerald-800">
              <Truck className="mt-px h-3.5 w-3.5 shrink-0 text-emerald-600" strokeWidth={1.8} />
              <span className="line-clamp-2">
                {freeDeliveryQty === 1
                  ? '১টি কিনলেই ডেলিভারি ফ্রি!'
                  : `${toBengaliNumber(freeDeliveryQty)}টি কিনলে ফ্রি ডেলিভারি`}
              </span>
            </p>
          )}

          {sortedTierDiscounts.length > 0 && (
            <p className="mt-1.5 flex items-start gap-1.5 text-[10px] sm:mt-2 sm:text-[11px] font-medium leading-snug text-[#7A5A10] animate-in fade-in duration-200">
              <Gift className="mt-px h-3.5 w-3.5 shrink-0 text-[#C99A2E]" strokeWidth={1.8} />
              <span className="line-clamp-2">
                {sortedTierDiscounts.length === 1
                  ? `${toBengaliNumber(sortedTierDiscounts[0].minQuantity)}টি কিনলে ${toBengaliNumber(sortedTierDiscounts[0].discountAmount)}৳ ছাড়!`
                  : sortedTierDiscounts.length === 2
                  ? `${toBengaliNumber(sortedTierDiscounts[0].minQuantity)}টিতে ${toBengaliNumber(sortedTierDiscounts[0].discountAmount)}৳ | ${toBengaliNumber(sortedTierDiscounts[1].minQuantity)}টিতে ${toBengaliNumber(sortedTierDiscounts[1].discountAmount)}৳ ছাড়`
                  : `${toBengaliNumber(sortedTierDiscounts[0].minQuantity)}টিতে ${toBengaliNumber(sortedTierDiscounts[0].discountAmount)}৳ | ${toBengaliNumber(sortedTierDiscounts[1].minQuantity)}টিতে ${toBengaliNumber(sortedTierDiscounts[1].discountAmount)}৳ (+কম্বো)`}
              </span>
            </p>
          )}

          {/* Purchase row: Buy now is the main action, the bag is the quiet second */}
          <div className="mt-auto pt-2.5 sm:pt-3.5">
            {isSoldOut ? (
              <div className="flex h-9 items-center justify-center border sm:h-11 border-[#EFE6CC] text-[11px] font-medium uppercase tracking-[0.2em] text-stone-400">Out of stock</div>
            ) : (
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleBuyNow}
                  className="group/buy flex h-9 min-w-0 flex-1 sm:h-11 cursor-pointer items-center justify-center gap-2 bg-[#2B2112] px-2 text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#F4DE9A] sm:text-[11px] sm:tracking-[0.2em] transition-colors hover:bg-[#3F3016] active:scale-[0.98]"
                  aria-label="Buy Now"
                >
                  Buy now
                  <ArrowRight className="hidden h-4 w-4 transition-transform duration-300 group-hover/buy:translate-x-1 min-[400px]:block" strokeWidth={1.8} />
                </button>
                <button
                  type="button"
                  onClick={handleAddToCartClick}
                  className="flex h-9 w-9 shrink-0 sm:h-11 sm:w-11 cursor-pointer items-center justify-center border border-[#2B2112]/25 text-[#2B2112] transition-colors hover:border-[#2B2112] hover:bg-[#FBF3DF] active:scale-95"
                  aria-label="Add to cart"
                >
                  <ShoppingBag className="h-[18px] w-[18px]" strokeWidth={1.6} />
                </button>
              </div>
            )}
          </div>
        </div>
      </article>

      {/* Glass Apple Toast Feedback */}
      {showWishlistToast && (
        <div className="fixed top-6 left-1/2 -translate-x-1/2 z-[9999] w-[90%] max-w-xs bg-white/70 backdrop-blur-xl border border-white/20 rounded-2xl px-4 py-3 shadow-[0_10px_35px_rgba(168,12,20,0.15)] flex items-center gap-3.5 animate-in slide-in-from-top-10 fade-in duration-300">
          <div className="w-9 h-9 rounded-full bg-white/90 flex items-center justify-center text-[#2B2112] shrink-0 border border-[#E0B04A]/40 shadow-xs">
            <Heart className={`w-4 h-4 ${wishlistToastText.includes('Added') ? 'fill-[#E0B04A]' : ''}`} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-stone-800 font-extrabold text-xs">{wishlistToastText}</p>
            <p className="text-stone-500 text-[10px] truncate">{product?.name}</p>
          </div>
        </div>
      )}

      {/* Auth Modal Sign In */}
      <AuthModal
        isOpen={showAuthModal}
        onClose={() => setShowAuthModal(false)}
        product={product}
      />
    </>
  );
}
