'use client';

import React from 'react';
import { MessageCircle, Phone, Users } from 'lucide-react';
import { formatCurrency } from '@/lib/utils';
import type { CustomerRow, Dashboard, NavTab } from '@/lib/dashboardMetrics';
import { BarRow, Empty, Panel, Stat } from './ui';

function waLink(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  const intl = digits.startsWith('880') ? digits : digits.startsWith('0') ? `88${digits}` : digits;
  return `https://wa.me/${intl}`;
}

function PersonRow({ c, extra }: { c: CustomerRow; extra: React.ReactNode }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-stone-900 text-[#F2C76E] text-xs font-bold">
        {(c.name || '?').trim().charAt(0).toUpperCase()}
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-bold">{c.name}</p>
        <p className="font-mono text-[11px] text-stone-500">{c.phone}</p>
      </div>
      {extra}
    </li>
  );
}

export function CustomersView({ d, onNavigate }: { d: Dashboard; onNavigate: (tab: NavTab) => void }) {
  const segTotal = Math.max(d.totalCustomersEver, 1);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Stat label="Total customers" value={String(d.totalCustomersEver)} sub="All time" />
        <Stat label="Active this period" value={String(d.customers)} sub={`${d.newCustomers} new · ${d.returningCustomers} returning`} />
        <Stat label="Repeat rate" value={`${d.repeatRate.toFixed(0)}%`} sub="Bought 2+ times (goal 30%)" tone={d.repeatRate >= 30 ? 'text-emerald-700' : 'text-amber-700'} />
        <Stat label="Top 3 share" value={`${d.top3Share.toFixed(0)}%`} sub="Of this period's revenue" tone={d.top3Share >= 40 ? 'text-amber-700' : 'text-stone-900'} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Panel title="Customer segments" subtitle="How loyal your customers are" icon={Users}>
          <div className="flex h-3 w-full overflow-hidden rounded-full bg-stone-100 mb-4">
            {d.segments.map((s) => (s.count > 0 ? <span key={s.key} className={s.color} style={{ width: `${(s.count / segTotal) * 100}%` }} title={`${s.key}: ${s.count}`} /> : null))}
          </div>
          <ul className="space-y-3">
            {d.segments.map((s) => (
              <li key={s.key} className="flex items-center justify-between gap-3 text-xs">
                <span className="flex items-center gap-2 min-w-0">
                  <span className={`h-2.5 w-2.5 rounded-full shrink-0 ${s.color}`} />
                  <span className="font-semibold text-stone-800">{s.key}</span>
                  <span className="text-stone-400 truncate hidden sm:inline">{s.hint}</span>
                </span>
                <span className="font-mono font-bold">{s.count}</span>
              </li>
            ))}
          </ul>
        </Panel>

        <Panel
          title="Best customers"
          subtitle="By spend this period"
          action={
            <button onClick={() => onNavigate('customers')} className="text-xs font-bold hover:underline cursor-pointer shrink-0">
              All →
            </button>
          }
        >
          {d.topCustomers.length === 0 ? (
            <Empty text="No customers in this period." />
          ) : (
            <ul className="divide-y divide-stone-100">
              {d.topCustomers.map((c) => (
                <PersonRow
                  key={c.phone}
                  c={c}
                  extra={
                    <div className="text-right">
                      <p className="font-mono text-sm font-bold">{formatCurrency(c.total)}</p>
                      <p className="text-[11px] text-stone-500">
                        {c.orders} order{c.orders === 1 ? '' : 's'}
                      </p>
                    </div>
                  }
                />
              ))}
            </ul>
          )}
        </Panel>

        <Panel title="Win them back" subtitle="Repeat buyers silent for 45+ days" icon={MessageCircle}>
          {d.atRisk.length === 0 ? (
            <Empty text="Nobody at risk right now." />
          ) : (
            <ul className="divide-y divide-stone-100">
              {d.atRisk.map((c) => (
                <PersonRow
                  key={c.phone}
                  c={c}
                  extra={
                    <div className="flex items-center gap-1.5">
                      <div className="text-right mr-1">
                        <p className="font-mono text-xs font-bold">{c.lastOrderDays}d ago</p>
                        <p className="text-[10px] text-stone-400">{formatCurrency(c.total)} lifetime</p>
                      </div>
                      <a href={`tel:${c.phone}`} aria-label={`Call ${c.name}`} className="flex h-8 w-8 items-center justify-center rounded-lg border border-stone-200 hover:bg-stone-100">
                        <Phone className="w-3.5 h-3.5" />
                      </a>
                      <a href={waLink(c.phone)} target="_blank" rel="noopener noreferrer" aria-label={`WhatsApp ${c.name}`} className="flex h-8 w-8 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100">
                        <MessageCircle className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  }
                />
              ))}
            </ul>
          )}
        </Panel>
      </div>
      <BarSplit d={d} />
    </div>
  );
}

function BarSplit({ d }: { d: Dashboard }) {
  if (d.customers === 0) return null;
  return (
    <Panel title="New vs returning" subtitle="Customers active this period">
      <ul className="space-y-3.5">
        <BarRow label="New customers" value={String(d.newCustomers)} pct={(d.newCustomers / Math.max(d.customers, 1)) * 100} color="bg-blue-500" />
        <BarRow label="Returning customers" value={String(d.returningCustomers)} pct={(d.returningCustomers / Math.max(d.customers, 1)) * 100} color="bg-emerald-500" />
      </ul>
    </Panel>
  );
}
