'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { transferPrice, type Product } from './catalog';
import { useStore } from './store-context';

export type CartLine = {
  key: string; // productId + talle
  productId: string;
  size: string;
  qty: number;
};

type CartCtx = {
  lines: (CartLine & { product: Product })[];
  count: number;
  subtotal: number; // lista / tarjeta
  subtotalTransfer: number; // abonando por transferencia
  open: boolean;
  setOpen: (v: boolean) => void;
  add: (p: Product, size: string, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
};

const Ctx = createContext<CartCtx | null>(null);
const STORAGE_KEY = 'narel-cart-v1';

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [raw, setRaw] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const { getById, settings } = useStore();

  // hidratar desde localStorage (solo cliente)
  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) setRaw(JSON.parse(saved));
    } catch {}
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(raw));
    } catch {}
  }, [raw, ready]);

  const add = useCallback((p: Product, size: string, qty = 1) => {
    const key = `${p.id}__${size}`;
    setRaw((prev) => {
      const hit = prev.find((l) => l.key === key);
      if (hit) return prev.map((l) => (l.key === key ? { ...l, qty: Math.min(l.qty + qty, 10) } : l));
      return [...prev, { key, productId: p.id, size, qty }];
    });
    setOpen(true);
  }, []);

  const setQty = useCallback((key: string, qty: number) => {
    setRaw((prev) => (qty <= 0 ? prev.filter((l) => l.key !== key) : prev.map((l) => (l.key === key ? { ...l, qty: Math.min(qty, 10) } : l))));
  }, []);

  const remove = useCallback((key: string) => setRaw((prev) => prev.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => setRaw([]), []);

  const value = useMemo<CartCtx>(() => {
    const lines = raw
      .map((l) => ({ ...l, product: getById(l.productId)! }))
      .filter((l) => !!l.product);
    return {
      lines,
      count: lines.reduce((a, l) => a + l.qty, 0),
      subtotal: lines.reduce((a, l) => a + l.product.price * l.qty, 0),
      subtotalTransfer: lines.reduce((a, l) => a + transferPrice(l.product.price, settings.transferDiscount) * l.qty, 0),
      open,
      setOpen,
      add,
      setQty,
      remove,
      clear,
    };
  }, [raw, open, add, setQty, remove, clear, getById, settings.transferDiscount]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCart debe usarse dentro de <CartProvider>');
  return c;
}
