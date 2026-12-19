'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  Video,
  Upload,
  ExternalLink,
  Trash2,
  Link2,
  RefreshCw,
  Search,
  AlertCircle,
  X
} from 'lucide-react';
import { Product } from '@/data/products';
import { SmartImage } from '@/components/ui/SmartImage';
import { useAdminDashboard } from '@/components/admin/AdminDashboardContext';
import { formatCurrency } from '@/lib/utils';
import { sendProductUpdateNotification } from '@/lib/socketClient';
import { getYouTubeEmbedUrl, isYouTubeUrl } from '@/lib/videoUtils';

function databaseMediaId(url: string | null | undefined): string | null {
  const match = url?.match(/\/api\/(?:images|upload)\/([a-f\d]{24})(?:[/?#]|$)/i);
  return match?.[1] ?? null;
}

// Vercel rejects request bodies over 4.5 MB, so larger videos cannot be uploaded live.
const MAX_VIDEO_MB = 4;

async function deleteDatabaseMedia(url: string | null | undefined): Promise<void> {
  const id = databaseMediaId(url);
  if (!id) return;

  try {
    await fetch('/api/upload', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ publicId: id }),
    });
  } catch (err) {
    // Cleanup should never make saving landing-page settings fail.
    console.warn('Could not delete old database media:', err);
  }
}

export function LandingPagesTab() {
  const admin = useAdminDashboard();
  const [products, setProducts] = useState<Product[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [searchFilter, setSearchFilter] = useState('');

  // The unsaved video URL, tied to the product it was typed for.
  const [draft, setDraft] = useState<{ id: string; url: string } | null>(null);
  const [localVideoPreview, setLocalVideoPreview] = useState<string>('');
  const [isUploading, setIsUploading] = useState<boolean>(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);

  useEffect(() => {
    return () => {
      if (localVideoPreview) URL.revokeObjectURL(localVideoPreview);
    };
  }, [localVideoPreview]);

  // Sync products from admin context or fetch if empty
  useEffect(() => {
    if (admin.productsList && admin.productsList.length > 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setProducts(admin.productsList);
      setSelectedProductId((currentId) => {
        // If an existing selection is already valid, preserve it
        if (currentId && admin.productsList.some((p) => p.id === currentId)) {
          return currentId;
        }
        // Default to the hijab landing product if present
        const hijab = admin.productsList.find(
          (p) => p.slug === 'premium-shiny-shade-jersey-branded-stone-hijab'
        );
        return hijab ? hijab.id : admin.productsList[0].id;
      });
    }
  }, [admin.productsList]);

  const selectedProduct = useMemo(() => {
    return products.find((p) => p.id === selectedProductId) || null;
  }, [products, selectedProductId]);

  const savedUrl = selectedProduct?.videoUrl || '';
  const videoUrl = draft && draft.id === selectedProductId ? draft.url : savedUrl;
  const setVideoUrl = (url: string) => setDraft({ id: selectedProductId, url });
  // A leftover landing discount is also cleared by saving, so it counts as a change.
  const isDirty = Boolean(
    selectedProduct && (videoUrl.trim() !== savedUrl || selectedProduct.landingDiscountPercentage != null)
  );

  const selectProduct = (id: string) => {
    setSelectedProductId(id);
    setLocalVideoPreview('');
    setUploadError(null);
  };

  // Price figures come straight from the product catalog
  const sellingPrice = selectedProduct?.price || 0;
  const regularPrice =
    selectedProduct?.originalPrice && selectedProduct.originalPrice > 0 ? selectedProduct.originalPrice : sellingPrice;
  const discount =
    regularPrice > sellingPrice && sellingPrice > 0 ? Math.round(((regularPrice - sellingPrice) / regularPrice) * 100) : 0;
  const savings = Math.max(0, regularPrice - sellingPrice);

  const isYouTube = isYouTubeUrl(videoUrl);
  const youTubeEmbedUrl = isYouTube ? getYouTubeEmbedUrl(videoUrl, { autoplay: false, mute: false, controls: true }) : null;
  const isShort = /youtube\.com\/shorts\//i.test(videoUrl);

  const handleVideoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const productId = selectedProductId;

    if (!file.type.startsWith('video/')) {
      setUploadError('Choose a video file (.mp4, .webm or .mov).');
      return;
    }

    if (file.size > MAX_VIDEO_MB * 1024 * 1024) {
      setUploadError(`This video is over ${MAX_VIDEO_MB} MB. Put it on YouTube and paste the link instead.`);
      e.target.value = '';
      return;
    }

    setIsUploading(true);
    setUploadError(null);
    setLocalVideoPreview(URL.createObjectURL(file));

    try {
      const formData = new FormData();
      formData.append('file', file);
      formData.append('folder', 'landing-videos');

      const res = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to upload video');
      }

      const uploaded = data.results?.[0] ?? data.uploaded?.[0];
      const uploadedUrl = uploaded?.secureUrl || uploaded?.url;
      if (!uploadedUrl) throw new Error('The upload finished but returned no video address.');

      setDraft({ id: productId, url: uploadedUrl });
      setLocalVideoPreview('');
      admin.addToast('success', 'Video uploaded. Save to put it on the page.');
    } catch (err) {
      console.error('Video upload error:', err);
      setUploadError(err instanceof Error ? err.message : 'Error uploading video');
      admin.addToast('error', 'Video upload failed. You can paste a video link instead.');
    } finally {
      setIsUploading(false);
      // Reset input value
      e.target.value = '';
    }
  };

  const handleSave = async () => {
    if (!selectedProduct) return;

    setIsSaving(true);

    try {
      const payload = {
        videoUrl: videoUrl.trim() || null,
        landingDiscountPercentage: null,
      };

      const res = await fetch(`/api/products/${selectedProduct.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save landing settings');
      }

      // Update product in local state
      setProducts((prev) =>
        prev.map((p) =>
          p.id === selectedProduct.id
            ? { ...p, videoUrl: payload.videoUrl ?? undefined, landingDiscountPercentage: undefined }
            : p
        )
      );
      setDraft(null);

      // Remove the previous database upload only after the product now points
      // at the new value. External URLs and YouTube URLs are left untouched.
      if (selectedProduct.videoUrl !== payload.videoUrl) {
        await deleteDatabaseMedia(selectedProduct.videoUrl);
      }

      sendProductUpdateNotification({
        type: 'update',
        product: { ...selectedProduct, ...payload },
        id: selectedProduct.id,
      });
      admin.addToast('success', 'Landing page saved.');
    } catch (err) {
      console.error('Save error:', err);
      admin.addToast('error', err instanceof Error ? err.message : 'Failed to save landing page settings');
    } finally {
      setIsSaving(false);
    }
  };

  const copyLink = async () => {
    if (!selectedProduct) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/landing/${selectedProduct.slug}`);
      admin.addToast('success', 'Page link copied.');
    } catch {
      admin.addToast('error', 'Could not copy the link.');
    }
  };

  const filteredProducts = useMemo(() => {
    const q = searchFilter.toLowerCase().trim();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category?.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        (p.code && p.code.toLowerCase().includes(q))
    );
  }, [products, searchFilter]);

  const card = 'rounded-2xl border border-stone-200 bg-white';
  const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#800020]/40';
  const quietButton = `inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-stone-200 bg-white px-3.5 text-[13px] font-semibold text-stone-700 transition-colors hover:border-stone-300 hover:bg-stone-50 active:scale-[0.98] cursor-pointer ${focusRing}`;

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)] 2xl:grid-cols-[360px_minmax(0,1fr)]">
      {/* ── Product list ── */}
      <aside className={`${card} overflow-hidden lg:sticky lg:top-4`}>
        <div className="space-y-3 border-b border-stone-100 p-4">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-semibold text-stone-900">Products</h2>
            <span className="text-xs tabular-nums text-stone-500">
              {searchFilter.trim() ? `${filteredProducts.length} of ${products.length}` : products.length}
            </span>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="text"
              value={searchFilter}
              onChange={(e) => setSearchFilter(e.target.value)}
              placeholder="Search name, code, category"
              aria-label="Search products"
              className="h-10 w-full rounded-lg border border-stone-200 bg-stone-50 pl-9 pr-9 text-[13px] focus:border-[#800020] focus:bg-white focus:outline-none"
            />
            {searchFilter && (
              <button
                type="button"
                onClick={() => setSearchFilter('')}
                aria-label="Clear search"
                className={`absolute right-2 top-1/2 -translate-y-1/2 cursor-pointer rounded-md p-1 text-stone-400 hover:text-stone-800 ${focusRing}`}
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <ul className="max-h-72 overflow-y-auto p-2 lg:max-h-[calc(100dvh-16rem)]">
          {filteredProducts.map((p) => {
            const active = p.id === selectedProductId;
            return (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => selectProduct(p.id)}
                  aria-current={active}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-xl p-2 text-left transition-colors ${focusRing} ${
                    active ? 'bg-[#FBEFF1]' : 'hover:bg-stone-50'
                  }`}
                >
                  <span className="relative h-14 w-11 shrink-0 overflow-hidden rounded-lg bg-stone-100">
                    <SmartImage src={p.images?.[0] || ''} alt="" fill sizes="44px" className="object-cover" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className={`line-clamp-2 text-[13px] font-medium leading-snug ${active ? 'text-[#800020]' : 'text-stone-800'}`}>
                      {p.name}
                    </span>
                    <span className="mt-0.5 flex items-center gap-2 text-xs tabular-nums text-stone-500">
                      {formatCurrency(p.price)}
                      {p.videoUrl && (
                        <span className="inline-flex items-center gap-1 text-emerald-700">
                          <Video className="h-3 w-3" /> Video
                        </span>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
          {filteredProducts.length === 0 && (
            <li className="px-3 py-8 text-center text-[13px] text-stone-500">
              {products.length === 0 ? 'No products to show yet.' : `Nothing matches "${searchFilter}".`}
            </li>
          )}
        </ul>
      </aside>

      {/* ── Selected product ── */}
      {selectedProduct ? (
        <div className="min-w-0 space-y-4">
          <section className={card}>
            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <h2 className="text-balance font-serif text-xl font-bold leading-tight text-stone-900">{selectedProduct.name}</h2>
                <p className="mt-1 truncate font-mono text-xs text-stone-500">/landing/{selectedProduct.slug}</p>
              </div>
              <div className="flex shrink-0 gap-2">
                <button type="button" onClick={copyLink} className={quietButton}>
                  <Link2 className="h-4 w-4" /> Copy link
                </button>
                <Link href={`/landing/${selectedProduct.slug}`} target="_blank" rel="noopener noreferrer" className={quietButton}>
                  <ExternalLink className="h-4 w-4" /> Open page
                </Link>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-px border-t border-stone-100 bg-stone-100 sm:grid-cols-4">
              {[
                { label: 'Offer price', value: formatCurrency(sellingPrice), tone: 'text-[#800020]' },
                { label: 'Regular price', value: formatCurrency(regularPrice), tone: 'text-stone-900' },
                { label: 'Discount', value: discount > 0 ? `${discount}%` : 'None', tone: 'text-stone-900' },
                { label: 'Customer saves', value: formatCurrency(savings), tone: savings > 0 ? 'text-emerald-700' : 'text-stone-900' },
              ].map((stat) => (
                <div key={stat.label} className="bg-white px-5 py-3.5">
                  <dt className="text-xs text-stone-500">{stat.label}</dt>
                  <dd className={`mt-0.5 text-lg font-semibold tabular-nums ${stat.tone}`}>{stat.value}</dd>
                </div>
              ))}
            </dl>
            <p className="rounded-b-2xl border-t border-stone-100 px-5 py-3 text-xs text-stone-500">
              Prices come from the product catalog.{' '}
              <Link href="/admin/products" className="font-semibold text-[#800020] underline-offset-2 hover:underline">
                Change them in Products
              </Link>
            </p>
          </section>

          <section className={`${card} p-5`}>
            <h3 className="text-sm font-semibold text-stone-900">Page video</h3>
            <p className="mt-0.5 text-[13px] text-stone-500">Optional. Without a video, the page shows the first product photo.</p>

            <div className="mt-4 grid gap-5 md:grid-cols-[minmax(0,1fr)_240px] xl:grid-cols-[minmax(0,1fr)_340px]">
              <div className="min-w-0 space-y-4">
                <label className="block">
                  <span className="mb-1.5 block text-[13px] font-medium text-stone-700">YouTube or video link</span>
                  <input
                    type="url"
                    value={videoUrl}
                    onChange={(e) => setVideoUrl(e.target.value)}
                    placeholder="https://youtu.be/…"
                    className="h-11 w-full rounded-lg border border-stone-200 bg-white px-3.5 font-mono text-xs focus:border-[#800020] focus:outline-none focus:ring-2 focus:ring-[#800020]/15"
                  />
                </label>

                <div>
                  <input
                    type="file"
                    id="video-upload-input"
                    accept="video/*"
                    onChange={handleVideoUpload}
                    disabled={isUploading}
                    className="peer sr-only"
                  />
                  <label
                    htmlFor="video-upload-input"
                    className="flex cursor-pointer items-center gap-3 rounded-xl border border-dashed border-stone-300 p-4 transition-colors hover:border-[#800020] hover:bg-[#FBEFF1]/40 peer-focus-visible:ring-2 peer-focus-visible:ring-[#800020]/40"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#FBEFF1] text-[#800020]">
                      {isUploading ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
                    </span>
                    <span>
                      <span className="block text-[13px] font-semibold text-stone-800">
                        {isUploading ? 'Uploading…' : 'Or upload a short clip'}
                      </span>
                      <span className="block text-xs text-stone-500">MP4, WebM or MOV, up to {MAX_VIDEO_MB} MB</span>
                    </span>
                  </label>
                </div>

                {uploadError && (
                  <p role="alert" className="flex items-start gap-2 rounded-lg bg-rose-50 p-3 text-[13px] text-rose-700">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    {uploadError}
                  </p>
                )}
              </div>

              <div>
                <div
                  className={`relative mx-auto w-full overflow-hidden rounded-xl bg-stone-100 ${
                    isShort ? 'aspect-[9/16] max-w-[220px]' : videoUrl || localVideoPreview ? 'aspect-video' : 'aspect-[4/5] max-w-[220px]'
                  }`}
                >
                  {isYouTube && youTubeEmbedUrl ? (
                    <iframe
                      src={youTubeEmbedUrl}
                      title="Video preview"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                      allowFullScreen
                      className="h-full w-full border-0"
                    />
                  ) : videoUrl || localVideoPreview ? (
                    <video src={localVideoPreview || videoUrl} controls playsInline className="h-full w-full bg-black object-contain" />
                  ) : (
                    <SmartImage src={selectedProduct.images?.[0] || ''} alt={selectedProduct.name} fill sizes="220px" className="object-cover" />
                  )}
                </div>
                <div className="mt-2 flex items-center justify-center gap-3 text-xs text-stone-500">
                  <span>{videoUrl || localVideoPreview ? 'Video preview' : 'Photo shown on the page'}</span>
                  {videoUrl && (
                    <button
                      type="button"
                      onClick={() => setVideoUrl('')}
                      className={`inline-flex cursor-pointer items-center gap-1 rounded font-semibold text-rose-700 hover:underline ${focusRing}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  )}
                </div>
              </div>
            </div>
          </section>

          <div className={`${card} sticky bottom-4 z-10 flex items-center justify-between gap-4 p-3 pl-5 shadow-lg shadow-stone-900/5`}>
            <p className="flex items-center gap-2 text-[13px] text-stone-600" aria-live="polite">
              <span className={`h-2 w-2 rounded-full ${isDirty ? 'bg-amber-500' : 'bg-emerald-500'}`} />
              {isDirty ? 'Unsaved changes' : 'Up to date'}
            </p>
            <div className="flex gap-2">
              {isDirty && videoUrl.trim() !== savedUrl && (
                <button type="button" onClick={() => setDraft(null)} className={quietButton}>
                  Discard
                </button>
              )}
              <button
                type="button"
                onClick={handleSave}
                disabled={!isDirty || isSaving || isUploading}
                className={`inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-[#800020] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#660019] active:scale-[0.98] disabled:cursor-default disabled:bg-stone-200 disabled:text-stone-500 ${focusRing}`}
              >
                {isSaving && <RefreshCw className="h-4 w-4 animate-spin" />}
                {isSaving ? 'Saving…' : 'Save changes'}
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className={`${card} p-10 text-center text-[13px] text-stone-500`}>Pick a product to set up its landing page.</div>
      )}
    </div>
  );
}
