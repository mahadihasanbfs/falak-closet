'use client';

import React, { createContext, useContext, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { CheckCircle2, ShoppingBag, Heart, X, ArrowRight } from 'lucide-react';

export interface ToastMessage {
  id: string;
  type: 'cart' | 'wishlist' | 'info';
  title: string;
  subtitle: string;
  image?: string;
  price?: number;
  actionLink?: string;
  actionText?: string;
}

interface ToastContextType {
  showToast: (toast: Omit<ToastMessage, 'id'>) => void;
}

const ToastContext = createContext<ToastContextType | undefined>(undefined);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const showToast = (toastData: Omit<ToastMessage, 'id'>) => {
    const id = Math.random().toString(36).substring(2, 9);
    const newToast: ToastMessage = { ...toastData, id };

    setToasts((prev) => [newToast, ...prev.slice(0, 2)]); // Keep max 3 toasts

    // Auto dismiss after 4 seconds
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4000);
  };

  const removeToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}

      {/* Toast Notification Container */}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-3 top-[76px] z-[60] mx-auto flex w-auto max-w-[400px] flex-col gap-2.5 sm:inset-x-auto sm:right-5 sm:top-[96px] sm:mx-0 sm:w-[400px]"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            role="status"
            className="pointer-events-auto relative overflow-hidden rounded-2xl border border-[#E0B04A]/40 bg-[#2B2112] text-[#FBF6E9] shadow-[0_24px_50px_-18px_rgba(43,33,18,0.75)] animate-in slide-in-from-top-4 fade-in duration-300 sm:slide-in-from-right-8"
          >
            <div className="flex items-center gap-3 py-2.5 pl-2.5 pr-2">
              {toast.image ? (
                <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-[#E0B04A]/50 bg-[#3F3016]">
                  <Image src={toast.image} alt="" fill sizes="44px" className="object-cover" />
                </div>
              ) : (
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#3F3016] text-[#F4DE9A]">
                  {toast.type === 'cart' ? <ShoppingBag className="h-5 w-5" /> : <Heart className="h-5 w-5 fill-[#E0B04A] text-[#E0B04A]" />}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-1.5 text-[12px] font-medium text-[#F4DE9A]">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{toast.title}</span>
                </p>
                <p className="mt-0.5 truncate text-[13px] text-[#FBF6E9]/80">{toast.subtitle}</p>
              </div>

              {toast.actionLink && (
                <Link
                  href={toast.actionLink}
                  onClick={() => removeToast(toast.id)}
                  className="flex h-9 shrink-0 items-center gap-1 rounded-full bg-[#F4DE9A] px-3.5 text-[12px] font-semibold text-[#2B2112] transition-colors hover:bg-[#E0B04A] active:scale-95"
                >
                  {toast.actionText || 'View'}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}

              <button
                onClick={() => removeToast(toast.id)}
                aria-label="Dismiss"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[#FBF6E9]/45 transition-colors hover:text-[#FBF6E9] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <span className="absolute inset-x-0 bottom-0 h-[2px] origin-left bg-[#E0B04A] [animation:toast-timer_4s_linear_forwards]" aria-hidden />
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used within a ToastProvider');
  return context;
}
