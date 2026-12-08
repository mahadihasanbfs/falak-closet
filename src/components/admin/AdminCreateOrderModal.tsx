'use client';

/**
 * AdminCreateOrderModal — the admin POS terminal.
 * Kept at this path so the admin layout import stays the same; the terminal itself lives in ./pos.
 */
import { PosTerminal } from '@/components/admin/pos/PosTerminal';
import type { Product } from '@/data/products';
import type { OrderRecord } from '@/context/CartContext';

interface AdminCreateOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOrderCreated: (order: OrderRecord) => void;
  /** Empty by default: a POS that can ring up demo products would create real orders for items the store does not stock. */
  productsList?: Product[];
}

export function AdminCreateOrderModal({ isOpen, onClose, onOrderCreated, productsList = [] }: AdminCreateOrderModalProps) {
  return <PosTerminal isOpen={isOpen} onClose={onClose} onOrderCreated={onOrderCreated} productsList={productsList} />;
}
