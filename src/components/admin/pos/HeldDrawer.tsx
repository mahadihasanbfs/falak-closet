'use client';

import React from 'react';
import { Clock, Play, Trash2, X } from 'lucide-react';
import type { Product } from '@/data/products';
import { formatCurrency, getProductVariationPrice } from '@/lib/utils';
import type { HeldTicket } from './posModel';

export function HeldDrawer({
  held,
  products,
  onResume,
  onDelete,
  onClose
}: {
  held: HeldTicket[];
  products: Product[];
  onResume: (t: HeldTicket) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const valueOf = (t: HeldTicket) =>
    t.lines.reduce((s, l) => {
      const p = byId.get(l.productId);
      return s + (p ? getProductVariationPrice(p, l.color, l.size) * l.qty : 0);
    }, 0);

  return (
    <div className="fixed inset-0 z-[75] flex justify-end bg-stone-900/40" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <aside role="dialog" aria-modal="true" aria-label="Held tickets" className="flex h-full w-full max-w-sm flex-col bg-white shadow-2xl animate-in slide-in-from-right duration-200">
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <div>
            <h3 className="text-base font-bold text-stone-900">Held tickets</h3>
            <p className="text-xs text-stone-500">Saved on this device. Resume any time.</p>
          </div>
          <button onClick={onClose} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full text-stone-500 hover:bg-stone-100 cursor-pointer">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {held.length === 0 ? (
            <p className="py-16 text-center text-sm text-stone-400">No held tickets.<br />Use <strong>Hold</strong> (F4) to park a sale.</p>
          ) : (
            <ul className="space-y-3">
              {held.map((t) => {
                const pieces = t.lines.reduce((s, l) => s + l.qty, 0);
                return (
                  <li key={t.id} className="rounded-2xl border border-stone-200 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-stone-900">{t.customer.name || (t.mode === 'walkin' ? 'Walk-in customer' : 'Delivery order')}</p>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-stone-500">
                          <Clock className="h-3 w-3" />
                          {new Date(t.savedAt).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })} · {pieces} piece{pieces === 1 ? '' : 's'}
                        </p>
                      </div>
                      <span className="font-mono text-sm font-bold text-stone-900">{formatCurrency(valueOf(t))}</span>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <button onClick={() => onResume(t)} className="flex h-10 flex-1 items-center justify-center gap-1.5 rounded-xl bg-stone-900 text-sm font-semibold text-white hover:bg-stone-800 cursor-pointer">
                        <Play className="h-4 w-4" /> Resume
                      </button>
                      <button onClick={() => onDelete(t.id)} aria-label="Delete held ticket" className="flex h-10 w-10 items-center justify-center rounded-xl border border-stone-200 text-stone-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer">
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </aside>
    </div>
  );
}
