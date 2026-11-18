'use client';

import { stockToCsv } from '@/lib/admin/importer';
import type { CategoryDef, DbProduct } from '@/lib/store-types';
import { btn } from '../ui';

type P = Pick<DbProduct, 'name' | 'variant' | 'category' | 'price' | 'sizeGroups' | 'stock'>;

export function downloadText(name: string, text: string, type = 'text/csv;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Descarga el stock actual como CSV (se abre con Excel). Sirve también como planilla para reimportar. */
export function ExportStockButton({ products, categories, label = 'Exportar Excel' }: { products: P[]; categories: CategoryDef[]; label?: string }) {
  return (
    <button
      type="button"
      onClick={() => downloadText(`narel-stock-${new Date().toISOString().slice(0, 10)}.csv`, stockToCsv(products, categories))}
      className={btn.outline}
    >
      {label}
    </button>
  );
}
