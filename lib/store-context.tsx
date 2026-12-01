'use client';

import { createContext, useContext, useMemo } from 'react';
import { waLink, type Product } from './catalog';
import type { Storefront } from './store-types';

type StoreCtx = Storefront & {
  getById: (id: string) => Product | undefined;
  /** Productos para grillas: excluye el drop en video si esa sección está activa. */
  gridProducts: Product[];
  /** Link de WhatsApp con el número configurado en el panel. */
  wa: (text: string) => string;
  /** true si se puede pagar online (Mercado Pago configurado en el servidor). */
  onlinePayments: boolean;
};

const Ctx = createContext<StoreCtx | null>(null);

export function StoreProvider({ data, onlinePayments = false, children }: { data: Storefront; onlinePayments?: boolean; children: React.ReactNode }) {
  const value = useMemo<StoreCtx>(() => {
    const byId = new Map(data.products.map((p) => [p.id, p]));
    const dropId = data.home.videoDrop ? data.home.videoDropId : null;
    return {
      ...data,
      getById: (id) => byId.get(id),
      gridProducts: data.products.filter((p) => p.id !== dropId),
      wa: (text) => waLink(text, data.settings.whatsappNumber),
      onlinePayments,
    };
  }, [data, onlinePayments]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const c = useContext(Ctx);
  if (!c) throw new Error('useStore debe usarse dentro de <StoreProvider>');
  return c;
}
