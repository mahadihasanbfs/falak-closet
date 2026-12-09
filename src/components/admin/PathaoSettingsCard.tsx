'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Eye, EyeOff, Truck, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';

interface PathaoView {
  clientId: string;
  username: string;
  storeId: string;
  baseUrl: string;
  hasClientSecret: boolean;
  hasPassword: boolean;
  savedByAdmin: boolean;
  envFallback: boolean;
  defaultDeliveryType: 48 | 12;
  defaultWeight: number;
  defaultInstruction: string;
}

type Notice = { kind: 'ok' | 'error'; text: string } | null;

const inputCls =
  'w-full px-3 py-2.5 bg-white border border-stone-200 rounded-xl text-stone-900 text-xs focus:outline-none focus:ring-1 focus:ring-stone-900';

/** Admin form for the Pathao courier API credentials. Secrets are write-only. */
export function PathaoSettingsCard() {
  const [view, setView] = useState<PathaoView | null>(null);
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [storeId, setStoreId] = useState('');
  const [baseUrl, setBaseUrl] = useState('');
  const [deliveryType, setDeliveryType] = useState<48 | 12>(48);
  const [weight, setWeight] = useState('0.5');
  const [note, setNote] = useState('');
  const [stores, setStores] = useState<Array<{ store_id: number; store_name: string }>>([]);
  const [loadingStores, setLoadingStores] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [notice, setNotice] = useState<Notice>(null);

  const apply = useCallback((v: PathaoView) => {
    setView(v);
    setClientId(v.clientId);
    setUsername(v.username);
    setStoreId(v.storeId);
    setBaseUrl(v.baseUrl);
    setDeliveryType(v.defaultDeliveryType);
    setWeight(String(v.defaultWeight));
    setNote(v.defaultInstruction);
    setClientSecret('');
    setPassword('');
  }, []);

  useEffect(() => {
    let alive = true;
    fetch('/api/admin/pathao')
      .then((r) => r.json())
      .then((d) => {
        if (alive && d.success) apply(d.settings);
      })
      .catch(() => {
        if (alive) setNotice({ kind: 'error', text: 'Could not load Pathao settings.' });
      });
    return () => {
      alive = false;
    };
  }, [apply]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/pathao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ clientId, clientSecret, username, password, storeId, baseUrl, defaultDeliveryType: deliveryType, defaultWeight: Number(weight), defaultInstruction: note }),
      });
      const d = await res.json();
      if (d.success) {
        apply(d.settings);
        setNotice({ kind: 'ok', text: 'Saved. Press “Test connection” to check it works.' });
      } else {
        setNotice({ kind: 'error', text: d.error || 'Could not save.' });
      }
    } catch {
      setNotice({ kind: 'error', text: 'Network error. Try again.' });
    } finally {
      setSaving(false);
    }
  };

  const loadStores = async () => {
    setLoadingStores(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/pathao', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'stores' }) });
      const d = await res.json();
      if (d.success && Array.isArray(d.stores) && d.stores.length > 0) {
        setStores(d.stores);
        if (!storeId) setStoreId(String(d.stores[0].store_id));
      } else {
        setNotice({ kind: 'error', text: d.error || 'No stores found. Save your login details first, then try again.' });
      }
    } catch {
      setNotice({ kind: 'error', text: 'Network error. Try again.' });
    } finally {
      setLoadingStores(false);
    }
  };

  const test = async () => {
    setTesting(true);
    setNotice(null);
    try {
      const res = await fetch('/api/admin/pathao', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'test' }),
      });
      const d = await res.json();
      setNotice(d.success ? { kind: 'ok', text: d.message || 'Connected to Pathao.' } : { kind: 'error', text: d.error || 'Could not connect.' });
    } catch {
      setNotice({ kind: 'error', text: 'Network error. Try again.' });
    } finally {
      setTesting(false);
    }
  };

  const source = !view
    ? null
    : view.savedByAdmin
      ? 'Using the details saved here.'
      : view.envFallback
        ? 'Using the details from the server settings (.env). Save here to override them.'
        : 'Not set up yet.';

  return (
    <div className="p-6 bg-white rounded-3xl border border-stone-200 shadow-sm space-y-6">
      <div className="pb-4 border-b border-stone-200">
        <h3 className="font-serif font-bold text-lg text-stone-900 flex items-center gap-2">
          <Truck className="w-5 h-5 text-stone-900" />
          <span>Pathao Courier</span>
        </h3>
        <p className="text-xs text-stone-500">
          Connects Pathao so you can send orders to the courier and track them. {source}
        </p>
      </div>

      <form onSubmit={save} className="space-y-5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="pathao-client-id" className="font-bold text-stone-700 text-[11px]">Client ID</label>
            <input id="pathao-client-id" value={clientId} onChange={(e) => setClientId(e.target.value)} autoComplete="off" className={inputCls} />
          </div>
          <div className="space-y-1">
            <label htmlFor="pathao-client-secret" className="font-bold text-stone-700 text-[11px]">Client Secret</label>
            <div className="relative">
              <input
                id="pathao-client-secret"
                type={showSecret ? 'text' : 'password'}
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                placeholder={view?.hasClientSecret ? '•••••••• saved. Type to replace' : ''}
                autoComplete="new-password"
                className={`${inputCls} pr-10`}
              />
              <button type="button" onClick={() => setShowSecret((v) => !v)} aria-label={showSecret ? 'Hide secret' : 'Show secret'} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-stone-400 hover:text-stone-700 cursor-pointer">
                {showSecret ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="pathao-username" className="font-bold text-stone-700 text-[11px]">Pathao Email (username)</label>
            <input id="pathao-username" type="email" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="off" className={inputCls} />
          </div>
          <div className="space-y-1">
            <label htmlFor="pathao-password" className="font-bold text-stone-700 text-[11px]">Pathao Password</label>
            <div className="relative">
              <input
                id="pathao-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={view?.hasPassword ? '•••••••• saved. Type to replace' : ''}
                autoComplete="new-password"
                className={`${inputCls} pr-10`}
              />
              <button type="button" onClick={() => setShowPassword((v) => !v)} aria-label={showPassword ? 'Hide password' : 'Show password'} className="absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-stone-400 hover:text-stone-700 cursor-pointer">
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="pathao-store-id" className="font-bold text-stone-700 text-[11px]">Pickup store</label>
            <div className="flex gap-2">
              {stores.length > 0 ? (
                <select id="pathao-store-id" value={storeId} onChange={(e) => setStoreId(e.target.value)} className={`${inputCls} cursor-pointer`}>
                  {stores.map((st) => (
                    <option key={st.store_id} value={String(st.store_id)}>{st.store_name} (#{st.store_id})</option>
                  ))}
                </select>
              ) : (
                <input id="pathao-store-id" inputMode="numeric" value={storeId} onChange={(e) => setStoreId(e.target.value)} placeholder="Store ID. Empty uses your first store" className={inputCls} />
              )}
              <button type="button" onClick={loadStores} disabled={loadingStores} className="shrink-0 px-3 bg-white border border-stone-300 hover:border-stone-900 text-stone-900 font-bold text-[11px] rounded-xl cursor-pointer disabled:opacity-50">
                {loadingStores ? '…' : 'Load stores'}
              </button>
            </div>
          </div>
          <div className="space-y-1">
            <label htmlFor="pathao-base-url" className="font-bold text-stone-700 text-[11px]">API address (optional)</label>
            <input id="pathao-base-url" value={baseUrl} onChange={(e) => setBaseUrl(e.target.value)} placeholder="https://api-hermes.pathao.com" className={inputCls} />
          </div>
          <div className="space-y-1">
            <label htmlFor="pathao-speed" className="font-bold text-stone-700 text-[11px]">Default delivery speed</label>
            <select id="pathao-speed" value={deliveryType} onChange={(e) => setDeliveryType(Number(e.target.value) === 12 ? 12 : 48)} className={`${inputCls} cursor-pointer`}>
              <option value={48}>Standard (48 hours)</option>
              <option value={12}>Express (12 hours)</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="pathao-weight" className="font-bold text-stone-700 text-[11px]">Default parcel weight (kg)</label>
            <input id="pathao-weight" type="number" step="0.1" min="0.5" max="10" value={weight} onChange={(e) => setWeight(e.target.value)} className={inputCls} />
          </div>
          <div className="space-y-1 sm:col-span-2">
            <label htmlFor="pathao-note" className="font-bold text-stone-700 text-[11px]">Default note for the rider</label>
            <input id="pathao-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={200} placeholder="Example: Please call the customer before delivery." className={inputCls} />
          </div>
        </div>

        {notice && (
          <p role="status" className={`flex items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium ${notice.kind === 'ok' ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>
            {notice.kind === 'ok' ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
            {notice.text}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" disabled={saving} className="px-5 py-2.5 bg-stone-900 hover:bg-stone-800 text-white font-bold text-xs rounded-xl transition-all shadow-sm cursor-pointer disabled:opacity-50 flex items-center gap-2">
            {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {saving ? 'Saving…' : 'Save Pathao settings'}
          </button>
          <button type="button" onClick={test} disabled={testing} className="px-5 py-2.5 bg-white border border-stone-300 hover:border-stone-900 text-stone-900 font-bold text-xs rounded-xl transition-all cursor-pointer disabled:opacity-50 flex items-center gap-2">
            {testing && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {testing ? 'Testing…' : 'Test connection'}
          </button>
        </div>
      </form>
    </div>
  );
}
