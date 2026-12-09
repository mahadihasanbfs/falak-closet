'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronDown, Palette, ShoppingBag, ClipboardList, PackageCheck } from 'lucide-react';
import { getFAQSchema } from '@/lib/schema';

const STEPS = [
  { icon: Palette, title: 'Pick your colours', desc: 'Open a hijab and tap “Add to cart” on every colour you like. You can mix colours in one order.' },
  { icon: ShoppingBag, title: 'Check your cart', desc: 'See your pieces and the total. Combo offers and free delivery are added for you.' },
  { icon: ClipboardList, title: 'Add your address', desc: 'Write your name, phone number and full address. You do not need an account.' },
  { icon: PackageCheck, title: 'Pay when it arrives', desc: 'Choose Cash on Delivery, or send bKash first. We confirm and send your parcel.' }
];

const FAQS = [
  {
    question: 'How do I pay?',
    answer: 'Cash on Delivery is the easiest: you pay when the parcel reaches your door. You can also send money by bKash and share the TrxID at checkout. We check it before we send your order.'
  },
  {
    question: 'How much is delivery?',
    answer: 'Inside Dhaka ৳80, Sub-area Dhaka ৳100, and outside Dhaka ৳150. Delivery is free when you buy 8 hijabs. You see the exact charge at checkout before you confirm.'
  },
  {
    question: 'Can I order more than one colour?',
    answer: 'Yes. Add each colour to your cart, then check out once. Buying more pieces can also give you a combo discount, which is shown on the product page.'
  },
  {
    question: 'Do I need an account?',
    answer: 'No. You can order as a guest with just your name, phone number and address.'
  },
  {
    question: 'How can I track my order?',
    answer: 'After you order, open Track order and enter your order ID or phone number. You will see each step of your parcel.'
  }
];

export default function HowToOrderClient() {
  const [open, setOpen] = useState<number | null>(0);
  const faqSchema = getFAQSchema(FAQS);

  return (
    <div className="mx-auto max-w-5xl px-4 pb-28 pt-8 text-[#2B2112] sm:px-6 sm:pt-12 lg:px-8 lg:pb-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }} />

      <header className="mx-auto max-w-2xl text-center">
        <p className="text-[10px] font-semibold uppercase tracking-[0.3em] text-[#8A6510]">How to order</p>
        <h1 className="mt-3 font-serif text-[34px] leading-[1.1] sm:text-5xl">
          Ordering is <em className="text-[#8A6510]">easy</em>
        </h1>
        <p className="mt-4 text-[15px] leading-relaxed text-[#2B2112]/65">Four small steps. It takes about two minutes.</p>
        <div className="mt-6 flex items-center justify-center gap-3 text-[#C99A2E]" aria-hidden>
          <span className="h-px w-14 bg-[#E0B04A]/60" />
          <span className="text-[10px]">✦</span>
          <span className="h-px w-14 bg-[#E0B04A]/60" />
        </div>
      </header>

      <ol className="mt-10 grid grid-cols-1 gap-4 sm:mt-12 sm:grid-cols-2">
        {STEPS.map((s, i) => {
          const Icon = s.icon;
          return (
            <li key={s.title} className="flex gap-4 rounded-[20px] border border-[#E0B04A]/45 bg-[#FFFDF8] p-5 shadow-[0_20px_44px_-34px_rgba(43,33,18,0.5)] sm:p-6">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#2B2112] font-serif text-xl font-semibold text-[#F4DE9A]">{i + 1}</span>
              <div className="min-w-0">
                <h2 className="flex items-center gap-2 font-serif text-[20px] leading-tight">
                  {s.title}
                  <Icon className="h-4 w-4 text-[#C99A2E]" strokeWidth={1.6} />
                </h2>
                <p className="mt-1.5 text-[14px] leading-relaxed text-[#2B2112]/65">{s.desc}</p>
              </div>
            </li>
          );
        })}
      </ol>

      <div className="mt-8 text-center">
        <Link href="/shop" className="inline-flex h-13 items-center gap-2 rounded-full bg-[#2B2112] px-8 py-4 text-[12px] font-semibold uppercase tracking-[0.2em] text-[#F4DE9A] transition-colors hover:bg-[#3F3016]">
          Start shopping <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <section className="mx-auto mt-16 max-w-2xl sm:mt-20">
        <h2 className="text-center font-serif text-3xl">Questions</h2>
        <div className="mt-6 divide-y divide-[#EFE6CC] border-y border-[#EFE6CC]">
          {FAQS.map((faq, idx) => {
            const isOpen = open === idx;
            return (
              <div key={faq.question}>
                <button
                  onClick={() => setOpen(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex min-h-[60px] w-full items-center justify-between gap-4 py-4 text-left cursor-pointer"
                >
                  <span className="font-serif text-[18px] leading-snug">{faq.question}</span>
                  <ChevronDown className={`h-5 w-5 shrink-0 text-[#8A6510] transition-transform ${isOpen ? 'rotate-180' : ''}`} />
                </button>
                {isOpen && <p className="pb-5 pr-8 text-[15px] leading-relaxed text-[#2B2112]/70">{faq.answer}</p>}
              </div>
            );
          })}
        </div>
        <p className="mt-8 text-center text-[14px] text-[#2B2112]/60">
          Still need help?{' '}
          <a href="https://wa.me/8801799775487?text=Hello%2C%20I%20need%20help%20with%20my%20order" target="_blank" rel="noopener noreferrer" className="font-medium text-[#8A6510] underline underline-offset-4">
            Message us on WhatsApp
          </a>
        </p>
      </section>
    </div>
  );
}
