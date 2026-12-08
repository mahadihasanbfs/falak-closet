'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  LayoutDashboard,
  Truck,
  Package,
  Tag,
  Users,
  BarChart3,
  Settings,
  ShieldAlert,
  FolderTree,
  Megaphone,
  Images,
  Star,
  LogOut,
  Wallet,
  Video,
  Plus,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
  type LucideIcon
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';

export type AdminTabType = 'overview' | 'orders' | 'products' | 'landing' | 'categories' | 'promotions' | 'customers' | 'analytics' | 'finances' | 'security' | 'settings' | 'delivery' | 'banners' | 'hero' | 'reviews';

interface AdminSidebarProps {
  pendingOrdersCount: number;
  productsCount: number;
  promosCount: number;
  dbSource: string;
  onLogout: () => void;
  onCloseMobileDrawer?: () => void;
  /** Desktop only: icon-only rail. */
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  onCreateOrder?: () => void;
}

/** Derive the active tab from the real URL segment (/admin/<tab>). */
export function activeTabFromPathname(pathname: string): AdminTabType {
  const segment = pathname.replace(/^\/admin\/?/, '').split('/')[0];
  const tabs: AdminTabType[] = [
    'overview', 'orders', 'products', 'landing', 'categories', 'promotions', 'customers',
    'finances', 'security', 'analytics', 'settings', 'delivery', 'banners', 'hero', 'reviews'
  ];
  return (tabs.find((t) => t === segment) || 'overview') as AdminTabType;
}

interface NavItem {
  id: AdminTabType;
  href: string;
  label: string;
  hint: string;
  icon: LucideIcon;
  badge?: React.ReactNode;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

export function AdminSidebar({
  pendingOrdersCount,
  productsCount,
  promosCount,
  dbSource,
  onLogout,
  onCloseMobileDrawer,
  collapsed = false,
  onToggleCollapse,
  onCreateOrder
}: AdminSidebarProps) {
  const pathname = usePathname();
  const activeTab = activeTabFromPathname(pathname);

  const pill = (value: number, tone: 'alert' | 'muted' | 'brand') => (
    <span
      className={`min-w-[22px] text-center px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold leading-none ${
        tone === 'alert'
          ? 'bg-[#9B050B] text-white'
          : tone === 'brand'
          ? 'bg-[#FDF2F3] text-[#9B050B] border border-[#F8D2D5]'
          : 'bg-stone-100 text-stone-600 border border-stone-200'
      }`}
    >
      {value > 99 ? '99+' : value}
    </span>
  );

  const sections: NavSection[] = [
    {
      title: 'Overview',
      items: [{ id: 'overview', href: '/admin', label: 'Dashboard', hint: 'Sales, orders and stock at a glance', icon: LayoutDashboard }]
    },
    {
      title: 'Sales',
      items: [
        {
          id: 'orders',
          href: '/admin/orders',
          label: 'Orders',
          hint: 'Track, confirm and ship customer orders',
          icon: Truck,
          badge: pendingOrdersCount > 0 ? pill(pendingOrdersCount, 'alert') : null
        },
        { id: 'customers', href: '/admin/customers', label: 'Customers', hint: 'Customer list and order history', icon: Users }
      ]
    },
    {
      title: 'Products',
      items: [
        { id: 'products', href: '/admin/products', label: 'All Products', hint: 'Add and edit products and stock', icon: Package, badge: pill(productsCount, 'muted') },
        { id: 'categories', href: '/admin/categories', label: 'Categories', hint: 'Organise products into groups', icon: FolderTree },
        { id: 'reviews', href: '/admin/reviews', label: 'Reviews', hint: 'Approve and manage customer reviews', icon: Star }
      ]
    },
    {
      title: 'Marketing',
      items: [
        {
          id: 'promotions',
          href: '/admin/promotions',
          label: 'Discount Codes',
          hint: 'Create and manage promo codes',
          icon: Tag,
          badge: promosCount > 0 ? pill(promosCount, 'brand') : null
        },
        { id: 'banners', href: '/admin/banners', label: 'Promo Banners', hint: 'Banners shown on the storefront', icon: Megaphone },
        { id: 'hero', href: '/admin/hero', label: 'Homepage Slider', hint: 'Hero slides on the home page', icon: Images },
        { id: 'landing', href: '/admin/landing', label: 'Landing Pages', hint: 'Campaign and video pages', icon: Video }
      ]
    },
    {
      title: 'Business',
      items: [
        { id: 'finances', href: '/admin/finances', label: 'Finances', hint: 'Income, expenses and profit', icon: Wallet },
        { id: 'analytics', href: '/admin/analytics', label: 'Reports', hint: 'Detailed sales reports', icon: BarChart3 }
      ]
    },
    {
      title: 'Settings',
      items: [
        { id: 'security', href: '/admin/security', label: 'Security', hint: 'Blocked IPs and fraud protection', icon: ShieldAlert },
        { id: 'settings', href: '/admin/settings', label: 'Store Settings', hint: 'Store, delivery and system options', icon: Settings }
      ]
    }
  ];

  const rail = collapsed; // icon-only layout

  return (
    <aside
      className={`w-full bg-white border-r border-stone-200 flex flex-col flex-shrink-0 h-full text-stone-900 transition-[width] duration-200 ${
        rail ? 'lg:w-[76px]' : 'lg:w-64'
      }`}
    >
      {/* Brand */}
      <div className={`border-b border-stone-100 ${rail ? 'px-2 py-4 flex justify-center' : 'px-5 pt-5 pb-4'}`}>
        {rail ? (
          <Link
            href="/admin"
            title="Falak Closet — Dashboard"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-stone-900 text-[#F2C76E] font-serif text-lg font-bold"
          >
            F
          </Link>
        ) : (
          <>
            <Logo variant="full" size="md" href="/admin" />
            <p className="mt-2 text-[10px] font-bold uppercase tracking-[0.18em] text-stone-400">Store Admin</p>
          </>
        )}
      </div>

      {/* Primary action */}
      {onCreateOrder && (
        <div className={rail ? 'px-3 pt-4' : 'px-4 pt-4'}>
          <button
            onClick={() => {
              onCreateOrder();
              onCloseMobileDrawer?.();
            }}
            title="Create a new order"
            className={`w-full flex items-center justify-center gap-2 rounded-xl bg-[#9B050B] hover:bg-[#800409] text-white text-xs font-bold shadow-sm transition-colors cursor-pointer ${
              rail ? 'h-10' : 'px-3 py-2.5'
            }`}
          >
            <Plus className="w-4 h-4" />
            {!rail && <span>New Order</span>}
          </button>
        </div>
      )}

      {/* Navigation — scrolls on short screens */}
      <nav
        aria-label="Admin navigation"
        className={`flex-1 overflow-y-auto py-4 space-y-4 [scrollbar-width:thin] ${rail ? 'px-3' : 'px-3'}`}
      >
        {sections.map((section) => (
          <div key={section.title} className="space-y-0.5">
            {rail ? (
              <div className="mx-2 mb-1.5 border-t border-stone-100 first:border-0" />
            ) : (
              <p className="px-3 pb-1 text-[10px] font-bold uppercase tracking-[0.16em] text-stone-400">{section.title}</p>
            )}
            {section.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <Link
                  key={item.id}
                  href={item.href}
                  title={rail ? `${item.label} — ${item.hint}` : item.hint}
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onCloseMobileDrawer?.()}
                  className={`group relative flex items-center rounded-xl text-[13px] font-semibold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#A80C14]/40 ${
                    rail ? 'justify-center h-11' : 'justify-between gap-2 pl-2 pr-3 py-2'
                  } ${
                    isActive
                      ? 'bg-stone-900 text-white shadow-sm'
                      : 'text-stone-600 hover:bg-stone-100 hover:text-stone-900'
                  }`}
                >
                  {isActive && !rail && (
                    <span className="absolute -left-3 top-1/2 -translate-y-1/2 h-5 w-1 rounded-r-full bg-[#F2C76E]" />
                  )}
                  <span className="flex items-center gap-3 min-w-0">
                    <span
                      className={`relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors ${
                        isActive
                          ? 'bg-white/10 text-[#F2C76E]'
                          : 'bg-stone-100 text-stone-500 group-hover:bg-white group-hover:text-stone-900'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      {rail && item.badge && (
                        <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-[#9B050B] ring-2 ring-white" />
                      )}
                    </span>
                    {!rail && <span className="truncate">{item.label}</span>}
                  </span>
                  {!rail && item.badge}
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer */}
      <div className="p-3 border-t border-stone-100 space-y-2">
        <a
          href="/"
          target="_blank"
          rel="noopener noreferrer"
          title="Open your store in a new tab"
          className={`flex items-center justify-center gap-2 rounded-xl border border-stone-200 text-xs font-bold text-stone-700 hover:bg-stone-50 transition-colors ${
            rail ? 'h-10' : 'px-3 py-2.5'
          }`}
        >
          <ExternalLink className="w-4 h-4" />
          {!rail && <span>View Store</span>}
        </a>

        {!rail && (
          <div
            className="flex items-center gap-2.5 px-3 py-2 rounded-xl bg-stone-50 border border-stone-200/70"
            title={dbSource ? `Connected: ${dbSource}` : undefined}
          >
            <span className="relative flex h-2.5 w-2.5 shrink-0">
              <span className="absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-60 motion-safe:animate-ping" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[11px] font-bold text-stone-800 leading-none">Store is online</p>
              <p className="mt-1 text-[10px] text-stone-500 leading-none">Falak Closet admin</p>
            </div>
          </div>
        )}

        <div className="flex items-center gap-2">
          <button
            onClick={onLogout}
            title="Sign out of admin"
            className={`flex-1 flex items-center justify-center gap-2 rounded-xl text-xs font-bold text-stone-600 hover:text-rose-700 hover:bg-rose-50 border border-stone-200 hover:border-rose-200 transition-all cursor-pointer ${
              rail ? 'h-10' : 'px-3 py-2.5'
            }`}
          >
            <LogOut className="w-4 h-4" />
            {!rail && <span>Sign out</span>}
          </button>
          {onToggleCollapse && (
            <button
              onClick={onToggleCollapse}
              aria-label={rail ? 'Expand sidebar' : 'Collapse sidebar'}
              title={rail ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-stone-200 text-stone-500 hover:text-stone-900 hover:bg-stone-50 transition-colors cursor-pointer"
            >
              {rail ? <PanelLeftOpen className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
