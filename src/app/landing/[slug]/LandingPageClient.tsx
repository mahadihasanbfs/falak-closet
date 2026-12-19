'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import { Check, Minus, Phone, Plus, Play, Tag, X, ZoomIn } from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { SmartImage } from '@/components/ui/SmartImage';
import { ProductZoomModal } from '@/components/product/ProductZoomModal';
import { Product } from '@/data/products';
import { useCart } from '@/context/CartContext';
import { useAnalytics } from '@/context/AnalyticsContext';
import { useToast } from '@/components/ui/Toast';
import { getYouTubeEmbedUrl, getYouTubeVideoId, isYouTubeUrl } from '@/lib/videoUtils';
import {
  parseAddressLocation,
  checkIsFreeDelivery,
} from '@/lib/shipping/locationBilingual';

const SHOP_PHONE = '01889020503';

function Field({
  label,
  name,
  value,
  onChange,
  placeholder,
  type = 'text',
  autoComplete,
  inputMode,
  pattern,
  maxLength,
}: {
  label: string;
  name: string;
  value: string;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
  placeholder?: string;
  type?: string;
  autoComplete?: string;
  inputMode?: 'text' | 'tel';
  pattern?: string;
  maxLength?: number;
}) {
  return (
    <div>
      <label htmlFor={`lp-${name}`} className="mb-1 block text-sm font-medium">
        {label}
      </label>
      {/* 16px text stops iPhones zooming in on focus */}
      <input
        id={`lp-${name}`}
        type={type}
        name={name}
        required
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        inputMode={inputMode}
        pattern={pattern}
        maxLength={maxLength}
        className="h-12 w-full rounded-lg border border-stone-300 bg-white px-3 text-base placeholder:text-stone-400 focus:border-[#2B2112] focus:outline-none focus:ring-1 focus:ring-[#2B2112]"
      />
    </div>
  );
}

interface LandingPageClientProps {
  initialProduct: Product;
}

export default function LandingPageClient({ initialProduct }: LandingPageClientProps) {
  const { placeOrder, products, freeShippingThreshold, announcement } = useCart();
  const { trackEvent } = useAnalytics();
  const { showToast } = useToast();

  const product = useMemo(() => {
    return products.find((p) => p.id === initialProduct.id || p.slug === initialProduct.slug) || initialProduct;
  }, [products, initialProduct]);

  // ─── Preset Color Definitions & Database Match ─────────────────────────────
  // High-converting curated shades as requested, backed by authentic Cloudinary images
  const presetColors = useMemo(
    () => [
      {
        name: 'Olive / Mint Green',
        hex: '#8A9E8A',
        image:
          'https://res.cloudinary.com/t9sxkcr3/image/upload/v1791361471/falak-closet/products/zyxn5eamdeq6przkkivo.png',
      },
      {
        name: 'Jet Black',
        hex: '#1E1E22',
        image:
          'https://res.cloudinary.com/t9sxkcr3/image/upload/v1791360999/falak-closet/products/ozxlbtshjyhebuglqvc8.jpg',
      },
      {
        name: 'Deep Maroon',
        hex: '#7A1C2E',
        image:
          'https://res.cloudinary.com/t9sxkcr3/image/upload/v1791361363/falak-closet/products/o96oauotyp6csupdiylb.jpg',
      },
      {
        name: 'Navy Blue',
        hex: '#1E355B',
        image:
          'https://res.cloudinary.com/t9sxkcr3/image/upload/v1791361413/falak-closet/products/amxqgsslvurh85nbh7gi.jpg',
      },
      {
        name: 'Pastel Pink',
        hex: '#E29FB6',
        image:
          'https://res.cloudinary.com/t9sxkcr3/image/upload/v1791361879/falak-closet/products/bjeu9cwfg01ebmm3sama.jpg',
      },
      {
        name: 'Nude Beige',
        hex: '#D7BAA6',
        image:
          'https://res.cloudinary.com/t9sxkcr3/image/upload/v1791362044/falak-closet/products/l1oxik5lqsb2crkefjx2.jpg',
      },
    ],
    []
  );

  const colorsList = useMemo(() => {
    if (Array.isArray(product.colors) && product.colors.length > 0) {
      return product.colors.map((c, i) => ({
        name: c.name,
        hex: c.hex || presetColors[i % presetColors.length]?.hex || '#1E1E22',
        image:
          c.images?.[0] ||
          product.images?.[i] ||
          product.images?.[0] ||
          presetColors[i % presetColors.length]?.image ||
          '',
      }));
    }
    if (Array.isArray(product.variations) && product.variations.length > 0) {
      const seen = new Set<string>();
      const fromVars: { name: string; hex: string; image: string }[] = [];
      product.variations.forEach((v, idx) => {
        if (v.colorName && !seen.has(v.colorName.toLowerCase())) {
          seen.add(v.colorName.toLowerCase());
          fromVars.push({
            name: v.colorName,
            hex: v.colorHex || presetColors[idx % presetColors.length]?.hex || '#1E1E22',
            image: v.imageUrl || product.images?.[idx] || product.images?.[0] || '',
          });
        }
      });
      if (fromVars.length > 0) return fromVars;
    }
    if (Array.isArray(product.images) && product.images.length > 0) {
      return product.images.map((img, i) => ({
        name: `Color ${i + 1}`,
        hex: presetColors[i % presetColors.length]?.hex || '#1E1E22',
        image: img,
      }));
    }
    return presetColors;
  }, [product.colors, product.variations, product.images, presetColors]);

  // Colors in the order (name → pieces). Nothing is chosen for the buyer, unless there is only one color.
  const [picks, setPicks] = useState<Record<string, number>>(() =>
    colorsList.length === 1 ? { [colorsList[0].name]: 1 } : {}
  );
  const [zoomed, setZoomed] = useState<{ image: string; name: string } | null>(null);

  const setPickQty = (colorName: string, qty: number) => {
    setPicks((p) => {
      const next = Math.max(0, Math.min(99, qty));
      if (next === 0) {
        const rest = { ...p };
        delete rest[colorName];
        return rest;
      }
      return { ...p, [colorName]: next };
    });
  };

  const basePrice = product.price || 0;
  const baseOriginalPrice = product.originalPrice || 0;

  const approvedReviews = useMemo(() => {
    return (product.reviewsList || []).filter((r) => (r.status ?? 'approved') === 'approved');
  }, [product.reviewsList]);


  const unitPriceOf = (colorName: string) => {
    const v = product.variations?.find((x) => x.colorName && x.colorName.toLowerCase() === colorName.toLowerCase());
    const vp = v ? (v.price ?? v.priceOverride) : undefined;
    if (typeof vp === 'number' && vp > 0) return vp;
    return basePrice > 0 ? basePrice : baseOriginalPrice > 0 ? baseOriginalPrice : 0;
  };
  const regularPriceOf = (colorName: string) => {
    const v = product.variations?.find((x) => x.colorName && x.colorName.toLowerCase() === colorName.toLowerCase());
    if (v && typeof v.originalPrice === 'number' && v.originalPrice > 0) return v.originalPrice;
    return baseOriginalPrice > 0 ? baseOriginalPrice : unitPriceOf(colorName);
  };
  const pickLines = Object.entries(picks)
    .filter(([, q]) => q > 0)
    .map(([name, qty]) => ({
      name,
      qty,
      unit: unitPriceOf(name),
      regular: regularPriceOf(name),
      hex: colorsList.find((c) => c.name.toLowerCase() === name.toLowerCase())?.hex,
    }));
  const quantity = pickLines.reduce((s, l) => s + l.qty, 0);
  const subtotal = pickLines.reduce((s, l) => s + l.unit * l.qty, 0);
  const listSavings = pickLines.reduce((s, l) => s + Math.max(0, l.regular - l.unit) * l.qty, 0);

  // The video never starts on its own: the visitor taps the play button first.
  const [videoStarted, setVideoStarted] = useState(false);
  const isYouTube = useMemo(() => isYouTubeUrl(product.videoUrl), [product.videoUrl]);
  const youTubeEmbedUrl = useMemo(
    () => (isYouTube ? getYouTubeEmbedUrl(product.videoUrl, { autoplay: true, mute: false, loop: false, controls: true }) : null),
    [product.videoUrl, isYouTube]
  );
  const youTubeThumb = useMemo(() => {
    const id = getYouTubeVideoId(product.videoUrl);
    return id ? `https://i.ytimg.com/vi/${id}/hqdefault.jpg` : null;
  }, [product.videoUrl]);

  // ─── Scroll Spy for Sticky Mobile Bar ─────────────────────────────────────
  const [showStickyBar, setShowStickyBar] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const hero = document.getElementById('hero-section');
      const checkout = document.getElementById('checkout-form');
      if (!hero || !checkout) return;

      const heroBottom = hero.getBoundingClientRect().bottom;
      const checkoutTop = checkout.getBoundingClientRect().top;
      const windowHeight = window.innerHeight;

      // Show after scrolling past hero, hide when reaching checkout form
      const isPastHero = heroBottom < 100;
      const isBeforeCheckout = checkoutTop > windowHeight - 100;

      setShowStickyBar(isPastHero && isBeforeCheckout);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [orderSuccess, setOrderSuccess] = useState<any | null>(null);
  const [isPolicyModalOpen, setIsPolicyModalOpen] = useState(false);

  // ── Smart Bilingual Address Parsing with Zero Mismatch Guarantee ─────────────
  const parsedAddress = useMemo(() => {
    return parseAddressLocation(address);
  }, [address]);

  const activeTier = parsedAddress.tier;

  const isFreeDeliveryUnlocked = useMemo(() => {
    return checkIsFreeDelivery(
      [{ product, quantity }],
      subtotal,
      Number(freeShippingThreshold),
      announcement
    );
  }, [product, quantity, subtotal, freeShippingThreshold, announcement]);

  const effectiveShippingFee = isFreeDeliveryUnlocked ? 0 : parsedAddress.rate;
  const deliveryFee = effectiveShippingFee;
  // Combo tier discount (same rule as the cart: highest tier whose minQuantity <= quantity)
  const comboDiscount = useMemo(() => {
    const tiers = (product.tierDiscounts || [])
      .filter((t) => t.minQuantity > 0 && t.discountAmount > 0)
      .sort((a, b) => b.minQuantity - a.minQuantity);
    return tiers.find((t) => quantity >= t.minQuantity)?.discountAmount ?? 0;
  }, [product.tierDiscounts, quantity]);
  const totalPayable = Math.max(0, subtotal - comboDiscount + deliveryFee);

  // Close policy modal on Escape key
  useEffect(() => {
    if (!isPolicyModalOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsPolicyModalOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPolicyModalOpen]);

  // A signed-in customer gets the form filled in; everyone else orders as a guest.
  const [sessionUser, setSessionUser] = useState<any | null>(null);

  // Fetch session on load and prefill shipping details if available
  useEffect(() => {
    let isMounted = true;
    const fetchSession = async () => {
      try {
        const res = await fetch('/api/auth/me', { cache: 'no-store' });
        if (!isMounted) return;
        if (res.ok) {
          const data = await res.json();
          if (data?.user) {
            setSessionUser(data.user);
            setFullName((prev) => prev || data.user.name || '');
            setPhone((prev) => prev || data.user.phone || '');
            setAddress((prev) => prev || data.user.fullAddress || '');
          }
        }
      } catch {
        // guest / offline mode
      }
    };

    fetchSession();

    const handleAuthChange = () => {
      fetchSession();
    };
    window.addEventListener('falak:auth-changed', handleAuthChange);
    return () => {
      isMounted = false;
      window.removeEventListener('falak:auth-changed', handleAuthChange);
    };
  }, []);

  const handleSwitchAccount = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch { }
    setSessionUser(null);
    window.dispatchEvent(new Event('falak:auth-changed'));
    showToast({
      type: 'info',
      title: 'Logged Out',
      subtitle: 'You can now sign in with a different account or order as new user.',
    });
  };

  // ─── Execute Order Placement ──────────────────────────────────────────────
  const executeOrderSubmission = async (targetUser?: any) => {
    setIsSubmitting(true);
    setFormError('');

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const digitsOnly = cleanPhone.replace(/\D/g, '').replace(/^88/, '');
    const cleanAddress = address.trim();

    try {
      const activeUser = targetUser || sessionUser;
      const effectiveEmail = activeUser?.email || `${digitsOnly}@falakcloset.com`;

      const orderPayload = {
        items: pickLines.map((l) => ({
          product,
          selectedColor: l.name,
          selectedSize: 'Free Size',
          quantity: l.qty,
        })),
        subtotal,
        discount: listSavings + comboDiscount,
        shippingFee: deliveryFee,
        total: totalPayable,
        shippingAddress: {
          fullName: cleanName,
          phone: digitsOnly,
          fullAddress: cleanAddress,
          district: parsedAddress.districtNameEn || (activeTier === 'dhaka_core' ? 'Dhaka' : 'Outside Dhaka'),
          division: parsedAddress.divisionNameEn || (activeTier === 'dhaka_core' ? 'Dhaka' : 'Outside Dhaka'),
          city: parsedAddress.districtNameEn || (activeTier === 'dhaka_core' ? 'Dhaka' : 'Outside Dhaka'),
        },
        deliveryMethod: activeTier === 'dhaka_core'
          ? 'Inside Dhaka (৳80)'
          : activeTier === 'dhaka_subarea'
          ? 'Sub-area Dhaka (৳100)'
          : `Outside Dhaka (৳150)${parsedAddress.districtNameEn ? ` - ${parsedAddress.districtNameEn}` : ''}`,
        paymentMethod: 'Cash on Delivery',
        deliveryZone: parsedAddress.divisionNameEn || activeTier,
        deliverySubArea: parsedAddress.thanaNameEn || parsedAddress.districtNameEn || undefined,
        paymentStatus: 'Pending',
        userEmail: effectiveEmail,
        userId: activeUser?.id,
      };

      const placed = await placeOrder(orderPayload as any);

      trackEvent('purchase', {
        orderId: placed.id,
        itemCount: quantity,
        totalValue: totalPayable,
        paymentMethod: 'Cash on Delivery',
      });

      showToast({
        type: 'info',
        title: 'অর্ডার হয়ে গেছে',
        subtitle: `অর্ডার আইডি: ${placed.id}`,
      });

      setOrderSuccess(placed);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Order error:', err);
      setFormError('অর্ডারটি নেওয়া যায়নি। আবার চেষ্টা করুন, অথবা আমাদের ফোন করুন।');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Main Order Submit Button Handler ─────────────────────────────────────
  const handleOrderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const cleanName = fullName.trim();
    const cleanPhone = phone.trim();
    const cleanAddress = address.trim();

    if (quantity === 0) {
      setFormError('আগে অন্তত একটি রঙ বেছে নিন।');
      return;
    }

    if (!cleanName) {
      setFormError('আপনার নাম লিখুন।');
      return;
    }

    // Normalise BD mobile number (11 digits, starts with 01)
    const digitsOnly = cleanPhone.replace(/\D/g, '').replace(/^88/, '');
    if (digitsOnly.length !== 11 || !digitsOnly.startsWith('01')) {
      setFormError('১১ ডিজিটের সঠিক মোবাইল নম্বর দিন (যেমন 017XXXXXXXX)।');
      return;
    }

    if (!cleanAddress || cleanAddress.length < 5) {
      setFormError('পুরো ঠিকানা লিখুন (বাড়ি, এলাকা, থানা, জেলা)।');
      return;
    }

    // 1. If already logged in, place the order under this authenticated account immediately
    if (sessionUser) {
      await executeOrderSubmission(sessionUser);
      return;
    }

    // 2. Direct guest checkout: any visitor can place an order without opening an account or logging in
    await executeOrderSubmission(null);
  };

  const bn = (n: number) => n.toLocaleString('bn-BD');

  // ─── Order placed ─────────────────────────────────────────────────────────
  if (orderSuccess) {
    return (
      <div className="min-h-screen bg-white px-4 py-12 text-[#2B2112] [font-family:var(--font-bengali),var(--font-sans),system-ui,sans-serif]">
        <div className="mx-auto max-w-md">
          <div className="mb-8">
            <Logo />
          </div>
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-emerald-700 text-white">
            <Check className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-2xl font-bold">ধন্যবাদ, {fullName}। অর্ডারটি পেয়েছি।</h1>
          <p className="mt-2 text-stone-600">কনফার্ম করতে আমরা আপনাকে ফোন করব।</p>

          <dl className="mt-6 divide-y divide-stone-200 border-y border-stone-200 text-sm">
            {[
              ['অর্ডার আইডি', orderSuccess.id],
              ['পণ্য', product.name],
              ['রঙ ও পরিমাণ', pickLines.map((l) => `${l.name} ×${l.qty}`).join(', ')],
              ['ফোন', phone],
              ['ডেলিভারি চার্জ', deliveryFee === 0 ? 'ফ্রি' : `৳${bn(deliveryFee)}`],
              ['মোট (ডেলিভারির সময় দেবেন)', `৳${bn(totalPayable)}`],
            ].map(([term, value]) => (
              <div key={term} className="flex justify-between gap-4 py-3">
                <dt className="text-stone-500">{term}</dt>
                <dd className="text-right font-semibold">{value}</dd>
              </div>
            ))}
          </dl>

          <div className="mt-6 flex gap-3">
            <Link href="/" className="flex h-12 flex-1 items-center justify-center rounded-lg border border-stone-300 font-semibold">
              হোম পেজ
            </Link>
            <a
              href={`https://wa.me/8801799775487?text=${encodeURIComponent(
                `Hello, I have placed an order. Order ID: ${orderSuccess.id} (${product.name})`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="flex h-12 flex-1 items-center justify-center rounded-lg bg-[#2B2112] font-semibold text-white"
            >
              WhatsApp করুন
            </a>
          </div>
        </div>
      </div>
    );
  }

  const freeThreshold = Number(freeShippingThreshold) > 0 ? Number(freeShippingThreshold) : 0;
  const productFeatures = (product.features || []).map((f) => f.trim()).filter(Boolean);
  const saveAmount = Math.max(0, regularPriceOf(colorsList[0]?.name || '') - unitPriceOf(colorsList[0]?.name || ''));
  // Free-delivery rules the landing order flow honors (store threshold, product quantity, store-wide combo)
  const freeDeliveryLines: string[] = [];
  const annActive = Boolean(announcement && announcement.isActive !== false && announcement.freeDeliveryOffer !== false);
  const annCategory = (announcement?.freeDeliveryCategory || 'hijab').toLowerCase();
  const annMinQty =
    typeof announcement?.freeDeliveryMinQty === 'number' && announcement.freeDeliveryMinQty > 0
      ? announcement.freeDeliveryMinQty
      : 8;
  const annAppliesHere =
    annActive &&
    (annCategory === 'all' ||
      (product.category || '').toLowerCase() === annCategory ||
      (product.subCategory || '').toLowerCase().includes(annCategory) ||
      product.name.toLowerCase().includes(annCategory));
  if (annAppliesHere) {
    const catBn = annCategory === 'hijab' ? 'হিজাব' : annCategory === 'all' ? 'পণ্য' : annCategory;
    freeDeliveryLines.push(`যেকোনো ${bn(annMinQty)}টি ${catBn} কিনলে ডেলিভারি ফ্রি`);
  }
  const prodFreeQty = Number(product.freeDeliveryQuantity) || 0;
  if (prodFreeQty > 0 && !(annAppliesHere && prodFreeQty === annMinQty)) {
    freeDeliveryLines.push(`এই পণ্য ${bn(prodFreeQty)}টি কিনলে ডেলিভারি ফ্রি`);
  }
  if (freeThreshold > 0) {
    freeDeliveryLines.push(`৳${bn(freeThreshold)} বা তার বেশি অর্ডারে ডেলিভারি ফ্রি`);
  }
  const comboTiers = (product.tierDiscounts || [])
    .filter((t) => t.minQuantity > 0 && t.discountAmount > 0)
    .sort((a, b) => a.minQuantity - b.minQuantity);
  const offerLines: string[] = [
    ...(saveAmount > 0 ? [`প্রতি পিসে ৳${bn(saveAmount)} সাশ্রয়`] : []),
    ...comboTiers.map((t) => `${bn(t.minQuantity)}টি কিনলে ৳${bn(t.discountAmount)} ছাড়`),
    ...freeDeliveryLines,
    // The store announcement text repeats the quantity rule when that rule already has its own line
    ...(!annAppliesHere && announcement && announcement.isActive !== false && announcement.message?.trim() ? [announcement.message.trim()] : []),
  ];
  const faqItems = [
    { q: 'পেমেন্ট কীভাবে করব?', a: 'ক্যাশ অন ডেলিভারি। পণ্য হাতে পেয়ে, দেখে নিয়ে ডেলিভারি ম্যানকে টাকা দিন। আগে কোনো টাকা লাগবে না।' },
    { q: 'ডেলিভারি কতদিনে পাব?', a: 'কনফার্মেশন কলের পর ২-৩ দিনের মধ্যে পার্সেল পাবেন।' },
    {
      q: 'ডেলিভারি চার্জ কত?',
      a: `ঢাকার ভেতরে ৳৮০, সাব-এরিয়ায় ৳১০০, ঢাকার বাইরে ৳১৫০।${freeDeliveryLines.length ? ` ${freeDeliveryLines.join('। ')}।` : ''}`,
    },
    {
      q: 'কোন কোন রঙে পাওয়া যায়?',
      a: colorsList.length > 0
        ? `${bn(colorsList.length)}টি রঙে পাওয়া যায়: ${colorsList.map((c) => c.name).join(', ')}। স্ক্রিনের কারণে রঙে সামান্য পার্থক্য হতে পারে।`
        : 'রঙ বেছে নিতে উপরের কালার সেকশন দেখুন। স্ক্রিনের কারণে রঙে সামান্য পার্থক্য হতে পারে।',
    },
    ...(product.material
      ? [{ q: 'কী কাপড়ে তৈরি?', a: `${product.name} তৈরি ${product.material} দিয়ে${product.workType ? `, কাজের ধরন: ${product.workType}` : ''}।` }]
      : []),
    { q: 'পছন্দ না হলে কী করব?', a: 'ডেলিভারি ম্যানের সামনে পার্সেল চেক করে নিন। ফেরত দিতে চাইলে পুরো পার্সেল ফেরত দিতে হবে এবং ডেলিভারি চার্জ দিতে হবে। আংশিক ডেলিভারি দেওয়া হয় না, আর পার্সেল রিসিভ করার পর রিটার্ন নেওয়া হয় না।' },
  ];

  const hasVideo = Boolean(product.videoUrl && product.videoUrl.trim());
  const isShort = /youtube\.com\/shorts\//i.test(product.videoUrl ?? '');
  const prices = colorsList.map((c) => unitPriceOf(c.name));
  const fromPrice = Math.min(...prices);
  const samePrice = fromPrice === Math.max(...prices);
  const firstRegular = regularPriceOf(colorsList[0]?.name || '');
  const heroImage = product.images?.[0] || colorsList[0]?.image || '';
  const morePiecesForFree = annAppliesHere && !isFreeDeliveryUnlocked && quantity > 0 ? annMinQty - quantity : 0;
  const facts = [
    ['কাপড়', product.material],
    ['কাজ', product.workType],
    ['রঙ', colorsList.length > 1 ? `${bn(colorsList.length)}টি` : ''],
    ['বৈশিষ্ট্য', productFeatures.join(', ')],
  ].filter((f): f is [string, string] => Boolean(f[1]) && f[1] !== 'N/A');

  const discountPercent = firstRegular > fromPrice ? Math.round(((firstRegular - fromPrice) / firstRegular) * 100) : 0;
  const headlineOffer = [
    discountPercent > 0 ? `${bn(discountPercent)}% ছাড়` : '',
    comboTiers[0] ? `${bn(comboTiers[0].minQuantity)}টি কিনলে ৳${bn(comboTiers[0].discountAmount)} ছাড়` : '',
    freeDeliveryLines[0] ?? '',
  ].filter(Boolean).join(' · ');

  const section = 'mx-auto max-w-7xl px-4 md:px-8';
  const primary = 'flex h-12 items-center justify-center gap-2 rounded-full bg-[#2B2112] px-6 font-semibold text-[#F4DE9A] transition-colors hover:bg-[#3F3016] disabled:opacity-60 cursor-pointer';

  return (
    <div className="min-h-screen bg-white pb-20 text-[#2B2112] lg:pb-0 [font-family:var(--font-bengali),var(--font-sans),system-ui,sans-serif]">
      <button
        type="button"
        onClick={() => scrollTo('colors')}
        className="flex w-full cursor-pointer items-center justify-center gap-2 bg-[#2B2112] px-4 py-3 text-center text-[15px] font-bold leading-snug text-[#F4DE9A] md:text-lg"
      >
        <Tag className="h-5 w-5 shrink-0" />
        <span>{headlineOffer || 'সারা বাংলাদেশে ক্যাশ অন ডেলিভারি'}</span>
      </button>

      <header className="border-b border-[#E0B04A]/50 bg-[#FFF9EA]">
        <div className={`${section} flex h-[76px] items-center justify-between gap-3`}>
          <Logo />
          <a href={`tel:${SHOP_PHONE}`} className="flex h-11 items-center gap-2 rounded-full border border-[#E0B04A]/60 bg-white px-4 text-sm font-semibold tabular-nums transition-colors hover:border-[#9A7416]">
            <Phone className="h-4 w-4 text-[#9A7416]" />
            <span className="hidden sm:inline">{SHOP_PHONE}</span>
            <span className="sm:hidden">কল করুন</span>
          </a>
        </div>
      </header>

      {/* ── Product ── */}
      <div className="bg-gradient-to-b from-[#FFF9EA] to-white">
      <section id="hero-section" className={`${section} grid gap-6 py-5 md:grid-cols-2 md:items-center md:gap-12 md:py-10`}>
        <button
          type="button"
          onClick={() => setZoomed({ image: heroImage, name: product.name })}
          aria-label="ছবি বড় করে দেখুন"
          className="relative aspect-square w-full cursor-zoom-in overflow-hidden rounded-2xl border border-[#E0B04A]/50 bg-stone-100"
        >
          <SmartImage src={heroImage} alt={product.name} fill sizes="(max-width: 767px) 100vw, 600px" className="object-cover" priority />
        </button>

        <div>
          <p className="mb-2 font-serif text-sm font-semibold uppercase tracking-[0.3em] text-[#9A7416]">Falak Closet</p>
          <h1 className="text-balance font-serif text-2xl font-bold leading-snug md:text-4xl">{product.name}</h1>
          <p className="mt-3 flex items-baseline gap-3">
            <span className="text-3xl font-bold">৳{bn(fromPrice)}</span>
            {!samePrice && <span className="text-stone-500">থেকে শুরু</span>}
            {firstRegular > fromPrice && <span className="text-lg text-stone-400 line-through">৳{bn(firstRegular)}</span>}
          </p>

          {offerLines.length > 0 && (
            <div className="mt-4 rounded-xl border border-[#C99A2E] bg-[#FBF3DF] p-4">
              <p className="flex items-center gap-2 font-bold">
                <Tag className="h-4 w-4 text-[#9A7416]" />
                চলতি অফার
              </p>
              <ul className="mt-2 space-y-1 text-[15px] font-semibold text-[#6E4F0C]">
                {offerLines.map((line) => (
                  <li key={line} className="flex gap-2">
                    <Check className="mt-1 h-4 w-4 shrink-0" />
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {product.description && <p className="mt-4 line-clamp-4 max-w-[60ch] leading-relaxed text-stone-600">{product.description}</p>}

          {facts.length > 0 && (
            <dl className="mt-5 divide-y divide-stone-200 border-y border-stone-200 text-sm">
              {facts.map(([term, value]) => (
                <div key={term} className="flex gap-4 py-2.5">
                  <dt className="w-20 shrink-0 text-stone-500">{term}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
            </dl>
          )}

          <button type="button" onClick={() => scrollTo('colors')} className={`${primary} mt-6 w-full md:w-auto md:px-12`}>
            রঙ বেছে অর্ডার করুন
          </button>
          <p className="mt-3 text-sm text-stone-500">ক্যাশ অন ডেলিভারি। ২–৩ দিনে পৌঁছাবে। পার্সেল দেখে টাকা দিন।</p>
        </div>
      </section>
      </div>

      {hasVideo && (
        <section className="border-t border-[#E0B04A]/40 bg-[#FFF9EA] py-8">
          <div className={`${section} flex flex-col items-center`}>
            <h2 className="text-xl font-bold after:mt-1.5 after:block after:h-0.5 after:w-10 after:bg-[#C99A2E] after:mx-auto">ভিডিওতে দেখুন</h2>
            <div className={`relative mt-4 w-full overflow-hidden rounded-lg bg-black ${isShort ? 'aspect-[9/16] max-w-[320px]' : 'aspect-video max-w-3xl'}`}>
              {isYouTube && youTubeEmbedUrl ? (
                videoStarted ? (
                  <iframe
                    src={youTubeEmbedUrl}
                    title={product.name}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                ) : (
                  <button type="button" onClick={() => setVideoStarted(true)} aria-label="ভিডিও চালু করুন" className="absolute inset-0 flex cursor-pointer items-center justify-center">
                    {youTubeThumb && (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={youTubeThumb} alt="" className="absolute inset-0 h-full w-full object-cover" />
                    )}
                    <span className="relative flex h-16 w-16 items-center justify-center rounded-full bg-black/70 text-white">
                      <Play className="ml-1 h-7 w-7 fill-white" />
                    </span>
                  </button>
                )
              ) : (
                <video src={product.videoUrl ?? undefined} poster={heroImage} controls playsInline preload="metadata" className="h-full w-full object-contain" />
              )}
            </div>
          </div>
        </section>
      )}

      {/* ── Order: choose on the left, confirm on the right ── */}
      <section id="colors" className="scroll-mt-2 border-t border-stone-200">
        <div className={`${section} grid gap-10 py-8 lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start`}>
          <div>
            <h2 className="text-xl font-bold after:mt-1.5 after:block after:h-0.5 after:w-10 after:bg-[#C99A2E]">১. রঙ বেছে নিন</h2>
            <p className="mt-1 text-sm text-stone-500">যত খুশি রঙ নিন। প্রতিটির নিচে পরিমাণ বাড়ানো-কমানো যাবে।</p>

            <ul className="mt-4 grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 xl:grid-cols-4">
              {colorsList.map((col) => {
                const qty = picks[col.name] ?? 0;
                return (
                  <li key={col.name} className="flex flex-col">
                    <div className="relative">
                      <button
                        type="button"
                        onClick={() => setPickQty(col.name, qty > 0 ? 0 : 1)}
                        aria-pressed={qty > 0}
                        aria-label={`${col.name} ${qty > 0 ? 'বাদ দিন' : 'যোগ করুন'}`}
                        className={`relative block aspect-[4/5] w-full cursor-pointer overflow-hidden rounded-lg bg-stone-100 ${qty > 0 ? 'ring-2 ring-[#2B2112] ring-offset-2' : ''}`}
                      >
                        <SmartImage src={col.image} alt={col.name} fill sizes="(max-width: 639px) 50vw, 260px" className="object-cover" />
                        {qty > 0 && (
                          <span className="absolute left-2 top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#2B2112] text-white">
                            <Check className="h-4 w-4" />
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setZoomed({ image: col.image, name: col.name })}
                        aria-label={`${col.name} বড় করে দেখুন`}
                        className="absolute right-2 top-2 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/90"
                      >
                        <ZoomIn className="h-4 w-4" />
                      </button>
                    </div>

                    <p className="mt-2 flex items-center gap-2 text-sm font-semibold">
                      <span className="h-3 w-3 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: col.hex }} />
                      <span className="truncate">{col.name}</span>
                    </p>
                    {!samePrice && <p className="text-sm text-stone-500">৳{bn(unitPriceOf(col.name))}</p>}

                    {qty === 0 ? (
                      <button
                        type="button"
                        onClick={() => setPickQty(col.name, 1)}
                        className="mt-2 h-11 cursor-pointer rounded-lg border border-stone-300 text-sm font-semibold transition-colors hover:border-[#2B2112]"
                      >
                        যোগ করুন
                      </button>
                    ) : (
                      <div className="mt-2 flex h-11 items-center justify-between rounded-lg bg-[#2B2112] text-white">
                        <button type="button" onClick={() => setPickQty(col.name, qty - 1)} aria-label={`${col.name} একটি কমান`} className="flex h-full w-12 cursor-pointer items-center justify-center">
                          <Minus className="h-4 w-4" />
                        </button>
                        <span className="font-bold" aria-live="polite">{bn(qty)}</span>
                        <button type="button" onClick={() => setPickQty(col.name, qty + 1)} aria-label={`${col.name} একটি বাড়ান`} className="flex h-full w-12 cursor-pointer items-center justify-center">
                          <Plus className="h-4 w-4" />
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <div id="checkout-form" className="scroll-mt-4 lg:sticky lg:top-4 lg:max-h-[calc(100dvh-2rem)] lg:overflow-y-auto">
            <form onSubmit={handleOrderSubmit} className="space-y-4 rounded-2xl border border-[#E0B04A]/60 bg-[#FFFDF6] p-4 md:p-5">
              <h2 className="text-xl font-bold">২. অর্ডার দিন</h2>

              {pickLines.length === 0 ? (
                <p className="rounded-lg bg-stone-50 p-3 text-sm text-stone-600">
                  এখনো কোনো রঙ বাছা হয়নি।{' '}
                  <button type="button" onClick={() => scrollTo('colors')} className="cursor-pointer font-semibold underline lg:hidden">
                    রঙ বেছে নিন
                  </button>
                </p>
              ) : (
                <ul className="divide-y divide-stone-200 border-y border-stone-200 text-sm">
                  {pickLines.map((l) => (
                    <li key={l.name} className="flex items-center gap-3 py-2">
                      <span className="h-3 w-3 shrink-0 rounded-full border border-black/15" style={{ backgroundColor: l.hex || '#E5E7EB' }} />
                      <span className="min-w-0 flex-1 truncate">
                        {l.name} × {bn(l.qty)}
                      </span>
                      <span className="font-semibold">৳{bn(l.unit * l.qty)}</span>
                      <button type="button" onClick={() => setPickQty(l.name, 0)} aria-label={`${l.name} বাদ দিন`} className="cursor-pointer p-1 text-stone-400 hover:text-rose-700">
                        <X className="h-4 w-4" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}

              {morePiecesForFree > 0 && <p className="text-sm font-semibold text-[#8A6410]">আর {bn(morePiecesForFree)}টি নিলে ডেলিভারি ফ্রি।</p>}

              {sessionUser && (
                <p className="text-sm text-stone-600">
                  {sessionUser.name || 'আপনার'} অ্যাকাউন্টে অর্ডার হবে।{' '}
                  <button type="button" onClick={handleSwitchAccount} className="cursor-pointer underline">
                    লগ আউট
                  </button>
                </p>
              )}

              <Field label="আপনার নাম" name="fullName" value={fullName} autoComplete="name" onChange={(e) => { setFullName(e.target.value); if (formError) setFormError(''); }} />
              <Field label="মোবাইল নম্বর" name="phone" type="tel" value={phone} placeholder="01XXXXXXXXX" autoComplete="tel-national" inputMode="tel" pattern="01[0-9]{9}" maxLength={11} onChange={(e) => { setPhone(e.target.value); if (formError) setFormError(''); }} />
              <Field label="পুরো ঠিকানা" name="street" value={address} placeholder="বাড়ি, রোড, এলাকা, থানা, জেলা" autoComplete="street-address" onChange={(e) => { setAddress(e.target.value); if (formError) setFormError(''); }} />

              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-stone-500">পণ্যের দাম</dt>
                  <dd>৳{bn(subtotal)}</dd>
                </div>
                {comboDiscount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <dt>ছাড়</dt>
                    <dd>−৳{bn(comboDiscount)}</dd>
                  </div>
                )}
                <div className="flex justify-between gap-3">
                  <dt className="text-stone-500">ডেলিভারি চার্জ {parsedAddress.isRecognized ? `(${parsedAddress.badgeLabelBn})` : ''}</dt>
                  <dd className="shrink-0">{deliveryFee === 0 ? 'ফ্রি' : `৳${bn(deliveryFee)}`}</dd>
                </div>
                <div className="flex justify-between border-t border-stone-200 pt-2 text-lg font-bold">
                  <dt>মোট</dt>
                  <dd>{quantity > 0 ? `৳${bn(totalPayable)}` : '—'}</dd>
                </div>
              </dl>
              <p className="text-xs text-stone-500">ঢাকায় ৳৮০, ঢাকার আশেপাশে ৳১০০, ঢাকার বাইরে ৳১৫০।</p>

              {formError && (
                <p role="alert" className="rounded-lg bg-rose-50 p-3 text-sm font-semibold text-rose-700">
                  {formError}
                </p>
              )}

              <button type="submit" disabled={isSubmitting} className={`${primary} w-full`}>
                {isSubmitting ? 'অর্ডার যাচ্ছে…' : 'অর্ডার কনফার্ম করুন'}
              </button>
              <p className="text-center text-sm text-stone-500">
                ক্যাশ অন ডেলিভারি ·{' '}
                <button type="button" onClick={() => setIsPolicyModalOpen(true)} className="cursor-pointer underline">
                  শর্তাবলী
                </button>
              </p>
            </form>
          </div>
        </div>
      </section>

      {approvedReviews.length > 0 && (
        <section className="border-t border-stone-200">
          <div className={`${section} py-8`}>
            <h2 className="text-xl font-bold after:mt-1.5 after:block after:h-0.5 after:w-10 after:bg-[#C99A2E]">ক্রেতাদের মতামত</h2>
            <ul className="mt-4 grid gap-x-10 gap-y-5 md:grid-cols-2">
              {approvedReviews.map((rev, index) => (
                <li key={rev.id || index} className="border-b border-stone-200 pb-4">
                  <p className="text-[#8A6410]" aria-label={`${rev.rating} / 5`}>{'★'.repeat(Math.min(5, Math.max(1, Math.round(rev.rating || 5))))}</p>
                  <p className="mt-1 leading-relaxed">{rev.comment}</p>
                  <p className="mt-1 text-sm text-stone-500">{rev.author}</p>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      <section className="border-t border-stone-200">
        <div className="mx-auto max-w-3xl px-4 py-8">
          <h2 className="text-xl font-bold after:mt-1.5 after:block after:h-0.5 after:w-10 after:bg-[#C99A2E]">প্রশ্ন ও উত্তর</h2>
          <div className="mt-3 divide-y divide-stone-200 border-y border-stone-200">
            {faqItems.map((item) => (
              <details key={item.q} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 font-semibold [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <Plus className="h-4 w-4 shrink-0 text-stone-400 group-open:hidden" />
                  <Minus className="hidden h-4 w-4 shrink-0 text-stone-400 group-open:block" />
                </summary>
                <p className="pb-4 text-stone-600">{item.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* Phone and tablet: the order total stays in reach */}
      {showStickyBar && (
        <div className="fixed inset-x-0 bottom-0 z-40 flex items-center gap-4 border-t border-stone-200 bg-white px-4 py-3 lg:hidden">
          <p className="leading-tight">
            <span className="block text-xs text-stone-500">{quantity > 0 ? `${bn(quantity)}টি বেছেছেন` : 'দাম'}</span>
            <span className="text-lg font-bold">৳{bn(quantity > 0 ? totalPayable : fromPrice)}</span>
          </p>
          <button type="button" onClick={() => scrollTo(quantity > 0 ? 'checkout-form' : 'colors')} className={`${primary} flex-1`}>
            {quantity > 0 ? 'অর্ডার দিন' : 'রঙ বেছে নিন'}
          </button>
        </div>
      )}

      <ProductZoomModal isOpen={Boolean(zoomed)} onClose={() => setZoomed(null)} imageUrl={zoomed?.image ?? ''} title={zoomed?.name ?? ''} />

      {isPolicyModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-label="ডেলিভারি ও অর্ডার নিয়মাবলী"
          onClick={(e) => e.target === e.currentTarget && setIsPolicyModalOpen(false)}
        >
          <div className="flex max-h-[90vh] w-full max-w-lg flex-col rounded-t-xl bg-white sm:rounded-xl">
            <div className="flex items-center justify-between border-b border-stone-200 px-5 py-3">
              <h3 className="text-lg font-bold">ডেলিভারি ও অর্ডার নিয়মাবলী</h3>
              <button type="button" onClick={() => setIsPolicyModalOpen(false)} aria-label="বন্ধ করুন" className="cursor-pointer p-1">
                <X className="h-5 w-5" />
              </button>
            </div>
            <ul className="list-disc space-y-2 overflow-y-auto px-9 py-4 text-sm leading-relaxed">
              {[
                '৮০% সফলভাবে ডেলিভারী নেওয়ার রেকর্ড থাকলে ক্যাশ অন ডেলিভারী পাবেন, না থাকলে ডেলিভারী চার্জ এডভান্স করে প্রোডাক্ট নিতে হবে।',
                'ডেলিভারি চার্জ: ঢাকার মধ্যে ৮০ টাকা, ঢাকার পাশ্ববর্তী এরিয়া ১০০ টাকা, ঢাকার বাহিরে ১৫০ টাকা।',
                'নাম, ফোন নম্বর ও ঠিকানা দিয়ে অর্ডার কনফার্ম করুন।',
                'আমাদের সব পণ্যের দাম ফিক্সড।',
                'পেইজ থেকে কনফার্মেশন কল দেওয়া হবে। কনফার্মেশন কলটি রিসিভ করার পর পার্সেলটি পাঠানো হবে।',
                'কলে কনফার্ম করার পর অর্ডার ক্যান্সেল বা চেঞ্জ করা হয় না।',
                'কনফার্মেশন কল পাওয়ার পর ২-৩ দিনে পার্সেল পাবেন।',
                'ক্যামেরা এবং ফোনের ডিসপ্লে এর ভিন্নতার জন্যে কালার লাইট কিংবা ডিপ দেখা যেতে পারে।',
                'ডেলিভারী ম্যানের সামনে পার্সেল চেক করে নিবেন।',
                'আমাদের পার্সেল রিটার্ন করতে হলে সম্পূর্ণ পার্সেল রিটার্ন করে দিবেন ডেলিভারী খরচ দিয়ে।',
                'আমাদের পেইজ থেকে কোনো পার্সিয়াল ডেলিভারী দেওয়া হয় না।',
                'পার্সেলটি রিসিভ করার পর আমাদের পেইজ থেকে রিটার্ন নেওয়া হয় না।',
              ].map((rule) => (
                <li key={rule}>{rule}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
