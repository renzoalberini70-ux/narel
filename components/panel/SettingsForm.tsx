'use client';

import { useState } from 'react';
import type { Settings, ShippingMethod } from '@/lib/store-types';
import { saveSettings } from '@/app/panel/actions';
import { useAction, useUnsavedWarning } from './client';
import { Field, SectionTitle, btn, inputCls } from './ui';
import { money } from './format';

export function SettingsForm({ settings, defaultPassword }: { settings: Settings; defaultPassword: boolean }) {
  const { pending, exec } = useAction();
  const [s, setS] = useState(settings);
  const [ann, setAnn] = useState(settings.announcements.join('\n'));
  const dirty = JSON.stringify(s) !== JSON.stringify(settings) || ann !== settings.announcements.join('\n');
  useUnsavedWarning(dirty);

  const set = (patch: Partial<Settings>) => setS({ ...s, ...patch });
  const num = (k: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement>) => set({ [k]: Number(e.target.value) || 0 } as Partial<Settings>);
  const txt = (k: keyof Settings) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => set({ [k]: e.target.value } as Partial<Settings>);
  const setMethod = (i: number, patch: Partial<ShippingMethod>) => set({ shippingMethods: s.shippingMethods.map((m, k) => (k === i ? { ...m, ...patch } : m)) });

  const save = () => exec(() => saveSettings({ ...s, announcements: ann.split('\n') }), 'Configuración guardada');

  return (
    <div className="max-w-4xl">
      <SectionTitle>Precios y promociones</SectionTitle>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        <Field label="Descuento transferencia / efectivo (%)" hint="Se aplica a todo el catálogo y a los pedidos.">
          <input type="number" min={0} max={90} value={Math.round(s.transferDiscount * 100)} onChange={(e) => set({ transferDiscount: (Number(e.target.value) || 0) / 100 })} className={inputCls} />
        </Field>
        <Field label="Cuotas sin interés (máximo)">
          <input type="number" min={1} max={24} value={s.maxInstallments} onChange={num('maxInstallments')} className={inputCls} />
        </Field>
        <Field label="Envío gratis desde ($)" hint="0 = nunca es gratis. Se mide sobre el total con descuento.">
          <input type="number" min={0} step={1000} value={s.freeShippingFrom} onChange={num('freeShippingFrom')} className={inputCls} />
        </Field>
        <Field label="Días con etiqueta “Nuevo”">
          <input type="number" min={0} max={365} value={s.newDays} onChange={num('newDays')} className={inputCls} />
        </Field>
        <Field label="Aviso de últimas unidades" hint="Avisa cuando un producto tiene esta cantidad o menos.">
          <input type="number" min={0} max={100} value={s.lowStockThreshold} onChange={num('lowStockThreshold')} className={inputCls} />
        </Field>
      </div>

      <SectionTitle>Envíos</SectionTitle>
      <div className="space-y-2">
        {s.shippingMethods.map((m, i) => (
          <div key={i} className="flex flex-wrap items-center gap-3 rounded-lg border border-edge bg-surface px-4 py-3">
            <input value={m.label} onChange={(e) => setMethod(i, { label: e.target.value })} placeholder="Nombre" className="min-w-0 flex-1 border border-edge px-3 py-2 font-grotesk text-[14px]" />
            <label className="flex items-center gap-2 font-mono text-[11px] text-dim">
              $
              <input type="number" min={0} step={100} disabled={m.pickup} value={m.pickup ? 0 : m.price} onChange={(e) => setMethod(i, { price: Number(e.target.value) || 0 })} className="w-28 border border-edge px-3 py-2 text-fg disabled:bg-canvas" />
            </label>
            <label className="flex items-center gap-2 font-grotesk text-[13px]">
              <input type="checkbox" checked={!!m.pickup} onChange={(e) => setMethod(i, { pickup: e.target.checked })} />
              Retiro en local
            </label>
            <button type="button" onClick={() => set({ shippingMethods: s.shippingMethods.filter((_, k) => k !== i) })} className="font-mono text-[18px] leading-none text-dim hover:text-red-400" aria-label="Quitar">×</button>
          </div>
        ))}
        <button type="button" onClick={() => set({ shippingMethods: [...s.shippingMethods, { id: '', label: '', price: 0 }] })} className={btn.small}>+ Método de envío</button>
        <p className="font-grotesk text-[13px] text-dim">Los precios son de referencia para cargar pedidos ({s.shippingMethods.filter((m) => !m.pickup).map((m) => `${m.label} ${money(m.price)}`).join(' · ') || 'sin envíos'}). En la tienda se muestran los nombres.</p>
      </div>

      <SectionTitle>Contacto</SectionTitle>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="WhatsApp (para los links)" hint="Con código de país, sin + ni espacios: 5493425903077">
          <input value={s.whatsappNumber} onChange={txt('whatsappNumber')} inputMode="numeric" className={inputCls} />
        </Field>
        <Field label="WhatsApp (como se muestra)">
          <input value={s.whatsappDisplay} onChange={txt('whatsappDisplay')} className={inputCls} />
        </Field>
        <Field label="Instagram (link)">
          <input value={s.instagramUrl} onChange={txt('instagramUrl')} className={inputCls} />
        </Field>
        <Field label="Instagram (usuario)">
          <input value={s.instagramHandle} onChange={txt('instagramHandle')} className={inputCls} />
        </Field>
        <Field label="Datos para transferir" hint="Alias, CBU, titular. Se usan en el mensaje “Datos de pago” de cada pedido." className="sm:col-span-2">
          <textarea value={s.transferInfo} onChange={txt('transferInfo')} rows={3} placeholder={'Alias: narel.local\nCBU: 0000000000000000000000\nTitular: ...'} className={inputCls} />
        </Field>
        <Field label="Nombre que aparece en el panel">
          <input value={s.ownerName} onChange={txt('ownerName')} className={inputCls} />
        </Field>
      </div>

      <SectionTitle>Barra de anuncios</SectionTitle>
      <Field label="Mensajes (uno por línea)" hint="Pasan en loop arriba de todo en la tienda. Vacío = no se muestra la barra.">
        <textarea value={ann} onChange={(e) => setAnn(e.target.value)} rows={7} className={inputCls} />
      </Field>

      <SectionTitle>Seguridad y respaldo</SectionTitle>
      <div className="space-y-4 font-grotesk text-[14px]">
        {defaultPassword && (
          <p className="border border-amber-400/30 bg-amber-400/10 p-4 text-amber-200">
            Estás usando la contraseña de prueba. Para cambiarla, agregá <code className="font-mono">ADMIN_PASSWORD=tu-clave</code> en el archivo <code className="font-mono">.env.local</code> y reiniciá el servidor. En producción es obligatoria.
          </p>
        )}
        <p className="text-dim">La contraseña del panel se configura en el servidor (<code className="font-mono">ADMIN_PASSWORD</code>). Al cambiarla se cierran todas las sesiones.</p>
        <a href="/api/panel/backup" className={btn.outline}>Descargar copia de seguridad</a>
        <p className="text-dim">Incluye productos, stock, pedidos y configuración. Las fotos subidas están en la carpeta <code className="font-mono">data/uploads</code> del servidor.</p>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-edge bg-canvas/95 px-4 py-4 backdrop-blur md:px-10 lg:left-64 xl:px-14">
        <div className="flex max-w-4xl items-center gap-4">
          <button onClick={save} disabled={pending || !dirty} className={btn.primary}>{pending ? 'Guardando…' : 'Guardar cambios'}</button>
          {dirty && (
            <>
              <span className="font-mono text-[12px] text-dim">Hay cambios sin guardar</span>
              <button onClick={() => { setS(settings); setAnn(settings.announcements.join('\n')); }} className={btn.link}>Descartar</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
