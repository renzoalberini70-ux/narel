'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { maxQty, type Product } from './catalog';
import { findCombos, priceProducts, type Combos } from './combos';
import { useStore } from './store-context';

export type CartLine = {
  key: string; // productId + talle
  productId: string;
  size: string;
  qty: number;
};

type CartCtx = {
  /** `max`: unidades que se pueden pedir de esa línea según el stock. */
  lines: (CartLine & { product: Product; max: number })[];
  count: number;
  subtotal: number; // lista / tarjeta
  subtotalTransfer: number; // abonando por transferencia (con los combos 2x1 a precio promocional)
  /** Combos del Sector 2x1 que se arman con lo que hay en el carrito. */
  combos: Combos;
  open: boolean;
  setOpen: (v: boolean) => void;
  add: (p: Product, size: string, qty?: number) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  /** Aviso cuando se ajustó una cantidad por falta de stock. */
  notice: string;
  clearNotice: () => void;
};

const Ctx = createContext<CartCtx | null>(null);
const STORAGE_KEY = 'narel-cart-v1';

const unidades = (n: number) => (n === 1 ? '1 unidad' : `${n} unidades`);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [raw, setRaw] = useState<CartLine[]>([]);
  const [open, setOpen] = useState(false);
  const [ready, setReady] = useState(false);
  const [notice, setNotice] = useState('');
  const { getById, settings, promos } = useStore();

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

  // si el stock bajó (o el carrito guardado es de antes), ajustar las cantidades y avisar
  useEffect(() => {
    if (!ready) return;
    const msgs: string[] = [];
    const next: CartLine[] = [];
    for (const l of raw) {
      const p = getById(l.productId);
      if (!p) {
        next.push(l);
        continue;
      }
      const max = maxQty(p, l.size);
      if (l.qty <= max) next.push(l);
      else if (max <= 0) msgs.push(`${p.name} (${l.size}) se agotó y lo sacamos del carrito.`);
      else {
        next.push({ ...l, qty: max });
        msgs.push(`De ${p.name} (${l.size}) quedan ${unidades(max)}: ajustamos la cantidad.`);
      }
    }
    if (msgs.length) {
      setRaw(next);
      setNotice(msgs.join(' '));
    }
  }, [raw, ready, getById]);

  const add = useCallback((p: Product, size: string, qty = 1) => {
    const key = `${p.id}__${size}`;
    const max = maxQty(p, size);
    setRaw((prev) => {
      const have = prev.find((l) => l.key === key)?.qty ?? 0;
      const want = have + qty;
      const final = Math.min(want, max);
      if (final < want) {
        setNotice(
          max <= 0
            ? `${p.name} (${size}) está agotado.`
            : have >= max
              ? `Ya tenés en el carrito las ${unidades(max)} que quedan de ${p.name} (${size}).`
              : `De ${p.name} (${size}) quedan ${unidades(max)}: agregamos ${final - have}.`,
        );
      }
      if (final <= 0) return prev;
      if (have) return prev.map((l) => (l.key === key ? { ...l, qty: final } : l));
      return [...prev, { key, productId: p.id, size, qty: final }];
    });
    setOpen(true);
  }, []);

  const setQty = useCallback(
    (key: string, qty: number) => {
      setRaw((prev) => {
        if (qty <= 0) return prev.filter((l) => l.key !== key);
        return prev.map((l) => {
          if (l.key !== key) return l;
          const p = getById(l.productId);
          const max = p ? maxQty(p, l.size) : qty;
          if (qty > max && p) setNotice(`De ${p.name} (${l.size}) quedan ${unidades(max)}.`);
          return { ...l, qty: Math.min(qty, max) };
        });
      });
    },
    [getById],
  );

  const remove = useCallback((key: string) => setRaw((prev) => prev.filter((l) => l.key !== key)), []);
  const clear = useCallback(() => setRaw([]), []);
  const clearNotice = useCallback(() => setNotice(''), []);

  const value = useMemo<CartCtx>(() => {
    const lines = raw
      .map((l) => {
        const product = getById(l.productId)!;
        return { ...l, product, max: product ? maxQty(product, l.size) : 0 };
      })
      .filter((l) => !!l.product);
    const subtotal = lines.reduce((a, l) => a + l.product.price * l.qty, 0);
    const combos = findCombos(lines, promos);
    return {
      lines,
      count: lines.reduce((a, l) => a + l.qty, 0),
      subtotal,
      subtotalTransfer: priceProducts(subtotal, combos, 'transferencia', settings.transferDiscount).products,
      combos,
      open,
      setOpen,
      add,
      setQty,
      remove,
      clear,
      notice,
      clearNotice,
    };
  }, [raw, open, add, setQty, remove, clear, notice, clearNotice, getById, promos, settings.transferDiscount]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useCart() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCart debe usarse dentro de <CartProvider>');
  return c;
}
