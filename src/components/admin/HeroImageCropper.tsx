'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Minus, Plus, X } from 'lucide-react';
import { HERO_IMAGE } from '@/lib/heroImage';

interface HeroImageCropperProps {
  file: File;
  onCancel: () => void;
  /** Receives the cropped 2000×800 WebP, ready to upload. */
  onDone: (cropped: File) => void;
}

const ASPECT = HERO_IMAGE.width / HERO_IMAGE.height;

/**
 * Fixed-frame cropper for homepage slides. Drag to move, zoom to resize.
 * Zooming all the way out fits the whole picture and fills the sides with ivory,
 * so artwork with text on it never has to be cut.
 */
export function HeroImageCropper({ file, onCancel, onDone }: HeroImageCropperProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [frameW, setFrameW] = useState(0);
  // null until the admin moves or zooms: then the picture sits filled and centred.
  const [view, setView] = useState<{ scale: number; x: number; y: number } | null>(null);
  const [busy, setBusy] = useState(false);
  const drag = useRef<{ px: number; py: number; x: number; y: number } | null>(null);

  const frameH = frameW / ASPECT;

  useEffect(() => {
    const url = URL.createObjectURL(file);
    const el = new window.Image();
    el.onload = () => setImg(el);
    el.src = url;
    return () => URL.revokeObjectURL(url);
  }, [file]);

  useEffect(() => {
    const node = frameRef.current;
    if (!node) return;
    const ro = new ResizeObserver(([entry]) => setFrameW(entry.contentRect.width));
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  const coverScale = img && frameW ? Math.max(frameW / img.naturalWidth, frameH / img.naturalHeight) : 1;
  const fitScale = img && frameW ? Math.min(frameW / img.naturalWidth, frameH / img.naturalHeight) : 1;
  const minScale = fitScale;
  const maxScale = coverScale * 3;

  /** Keep the picture covering the frame, or centred inside it when smaller. */
  const clamp = useCallback(
    (x: number, y: number, s: number) => {
      if (!img) return { x, y };
      const w = img.naturalWidth * s;
      const h = img.naturalHeight * s;
      const cx = w >= frameW ? Math.min(0, Math.max(frameW - w, x)) : (frameW - w) / 2;
      const cy = h >= frameH ? Math.min(0, Math.max(frameH - h, y)) : (frameH - h) / 2;
      return { x: cx, y: cy };
    },
    [img, frameW, frameH]
  );

  const scale = view?.scale ?? coverScale;
  const pos = view
    ? { x: view.x, y: view.y }
    : img
      ? { x: (frameW - img.naturalWidth * coverScale) / 2, y: (frameH - img.naturalHeight * coverScale) / 2 }
      : { x: 0, y: 0 };

  const zoomTo = (next: number) => {
    const s = Math.min(maxScale, Math.max(minScale, next));
    // Zoom around the frame centre.
    const cx = frameW / 2;
    const cy = frameH / 2;
    const x = cx - ((cx - pos.x) * s) / scale;
    const y = cy - ((cy - pos.y) * s) / scale;
    setView({ scale: s, ...clamp(x, y, s) });
  };

  const onPointerDown = (e: React.PointerEvent) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, x: pos.x, y: pos.y };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const d = drag.current;
    setView({ scale, ...clamp(d.x + e.clientX - d.px, d.y + e.clientY - d.py, scale) });
  };
  const onPointerUp = () => {
    drag.current = null;
  };

  const handleDone = async () => {
    if (!img || !frameW) return;
    setBusy(true);
    const canvas = document.createElement('canvas');
    canvas.width = HERO_IMAGE.width;
    canvas.height = HERO_IMAGE.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setBusy(false);
      return;
    }
    const k = HERO_IMAGE.width / frameW; // frame px → output px
    ctx.fillStyle = HERO_IMAGE.background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, pos.x * k, pos.y * k, img.naturalWidth * scale * k, img.naturalHeight * scale * k);
    canvas.toBlob(
      (blob) => {
        setBusy(false);
        if (!blob) return;
        const name = file.name.replace(/\.[^.]+$/, '') + '-slide.webp';
        onDone(new File([blob], name, { type: 'image/webp' }));
      },
      'image/webp',
      0.92
    );
  };

  const small = img ? img.naturalWidth < HERO_IMAGE.width * 0.6 : false;
  const step = (maxScale - minScale) / 20 || 0.01;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-2xl overflow-hidden rounded-3xl bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-stone-100 px-5 py-4">
          <div>
            <h3 className="font-serif text-lg text-[#2B2112]">Adjust slide picture</h3>
            <p className="text-[11px] text-stone-500">
              Drag to move. Zoom out to show the whole picture. Saved at {HERO_IMAGE.width}×{HERO_IMAGE.height}.
            </p>
          </div>
          <button type="button" onClick={onCancel} className="rounded-xl p-2 hover:bg-stone-100" aria-label="Cancel">
            <X className="h-4 w-4 text-stone-500" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div
            ref={frameRef}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerUp}
            className="relative w-full cursor-grab touch-none select-none overflow-hidden rounded-2xl ring-1 ring-[#E6D9AE] active:cursor-grabbing"
            style={{ aspectRatio: `${HERO_IMAGE.width} / ${HERO_IMAGE.height}`, background: HERO_IMAGE.background }}
          >
            {img && (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={img.src}
                alt=""
                draggable={false}
                className="pointer-events-none absolute left-0 top-0 max-w-none"
                style={{
                  width: img.naturalWidth * scale,
                  height: img.naturalHeight * scale,
                  transform: `translate(${pos.x}px, ${pos.y}px)`
                }}
              />
            )}
            {/* Rule-of-thirds guide */}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }).map((_, i) => (
                <div key={i} className="border border-white/25" />
              ))}
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => zoomTo(scale - step)}
              className="rounded-full border border-stone-200 p-1.5 hover:bg-stone-50"
              aria-label="Zoom out"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <input
              type="range"
              min={minScale}
              max={maxScale}
              step={step / 5}
              value={scale}
              onChange={(e) => zoomTo(Number(e.target.value))}
              className="flex-1 accent-[#2B2112]"
              aria-label="Zoom"
            />
            <button
              type="button"
              onClick={() => zoomTo(scale + step)}
              className="rounded-full border border-stone-200 p-1.5 hover:bg-stone-50"
              aria-label="Zoom in"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => zoomTo(fitScale)}
              className="rounded-full border border-stone-200 px-3 py-1.5 text-[11px] font-semibold text-stone-700 hover:bg-stone-50"
            >
              Show whole picture
            </button>
            <button
              type="button"
              onClick={() => zoomTo(coverScale)}
              className="rounded-full border border-stone-200 px-3 py-1.5 text-[11px] font-semibold text-stone-700 hover:bg-stone-50"
            >
              Fill frame
            </button>
          </div>

          {small && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
              This picture is small ({img?.naturalWidth}×{img?.naturalHeight}). It may look soft on large screens. Best size is{' '}
              {HERO_IMAGE.width}×{HERO_IMAGE.height}.
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2 border-t border-stone-100 px-5 py-4">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl px-4 py-2.5 text-xs font-bold text-stone-600 hover:bg-stone-100"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleDone}
            disabled={!img || busy}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2B2112] px-4 py-2.5 text-xs font-bold text-[#F4DE9A] hover:bg-[#3F3016] disabled:opacity-60"
          >
            <Check className="h-3.5 w-3.5" />
            {busy ? 'Saving…' : 'Use this'}
          </button>
        </div>
      </div>
    </div>
  );
}
