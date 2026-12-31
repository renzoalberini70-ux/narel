// Importador (columna Combo) y medios que ofrece Mercado Pago.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { loadTs } from './helpers.mjs';

const { parseTable, planImport, readLines } = loadTs('lib/admin/importer.ts');
const { excludedTypes } = loadTs('lib/payments/mercadopago.ts');

const cats = [{ id: 'boxys', label: 'Boxys', visible: true, sizes: ['S', 'M'] }];
const promos = [
  { id: 'bermudas', title: 'Boxy', qty: 2, total: 17999, visible: false },
  { id: 'boxys', title: 'Boxys', qty: 2, total: 29999, visible: true },
  { id: 'jean-2x', title: 'Pantalón', qty: 2, total: 1, visible: true },
];
const old = { id: '1', name: 'Boxy Tribal', variant: 'Negro', price: 17999, sizeGroups: [{ label: 'Talle', sizes: ['M'] }], stock: { 'Talle|M': 2 } };
const plan = (rows, products = [old]) => {
  const { lines, errors } = readLines(parseTable(['Producto;Color;Categoría;Precio;Combo;M', ...rows].join('\n')));
  assert.deepEqual(errors, []);
  return planImport(lines, products, cats, promos, { mode: 'set', create: true, defaultCategory: '' });
};

test('importador: asigna el combo por título o slug, sin mayúsculas ni tildes', () => {
  for (const [text, id] of [['BOXYS', 'boxys'], ['pantalon', 'jean-2x'], ['Jean-2X', 'jean-2x']]) {
    const [p] = plan([`Nueva;Roja;Boxys;17999;${text};3`]);
    assert.deepEqual([p.status, p.combo?.id], ['create', id], text);
  }
});
test('importador: asignar el combo cuenta como cambio en una prenda que ya existe', () => {
  assert.deepEqual([plan(['Boxy Tribal;Negro;;;boxys;'])[0]].map((p) => [p.status, p.combo?.id])[0], ['update', 'boxys']);
  assert.equal(plan(['Boxy Tribal;Negro;;;boxys;'], [{ ...old, promoId: 'boxys' }])[0].status, 'same');
  assert.equal(plan(['Boxy Tribal;Negro;;;;'], [{ ...old, promoId: 'boxys' }])[0].status, 'same'); // vacío no cambia nada
});
test('importador: combo inexistente marca error solo en esa fila', () => {
  const [a, b, c] = plan(['Nueva;Roja;Boxys;17999;Camperas;3', 'Boxy Tribal;Negro;;;Camperas;5', 'Otra;Azul;Boxys;17999;Boxys;1']);
  assert.deepEqual([a.status, b.status, c.status], ['error', 'error', 'create']);
  assert.match(a.message, /No existe el combo "Camperas"/);
});
test('importador: avisa si el combo está oculto', () => {
  assert.match(plan(['Nueva;Roja;Boxys;17999;Boxy;3'])[0].message, /oculto/);
});

test('Mercado Pago: débito y crédito no se cruzan', () => {
  const debito = excludedTypes('debito', true);
  assert.ok(debito.includes('credit_card') && debito.includes('prepaid_card') && !debito.includes('debit_card'));
  const credito = excludedTypes('credito', false);
  assert.ok(credito.includes('debit_card') && !credito.includes('credit_card'));
  assert.ok(!excludedTypes('tarjeta', false).includes('debit_card')); // pedidos viejos: igual que antes
});

const { createPreference } = loadTs('lib/payments/mercadopago.ts');
/** Lo que se le manda a Mercado Pago para armar el link (sin llamar a su API). */
async function preference(mode, legacy = false) {
  const real = globalThis.fetch;
  let sent;
  globalThis.fetch = async (_url, init) => ((sent = JSON.parse(init.body)), Response.json({ id: '1', init_point: 'https://mp.test' }));
  try {
    await createPreference({ code: 'TESTAAAA', title: 'x', total: 47100, mode, combo: false, legacy, maxInstallments: 3, payer: { name: 'A B', email: '', phone: '', dni: '' }, siteUrl: 'https://narel.test' });
  } finally {
    globalThis.fetch = real;
  }
  return { total: sent.items[0].unit_price, cuotas: sent.payment_methods.installments, sin: sent.payment_methods.excluded_payment_types.map((t) => t.id) };
}

test('Mercado Pago: solo dinero en cuenta o transferencia, sin tarjetas ni cuotas', async () => {
  const p = await preference('mercadopago');
  assert.equal(p.total, 47100);
  assert.equal(p.cuotas, 1);
  // digital_currency = Cuotas sin Tarjeta
  for (const t of ['credit_card', 'debit_card', 'prepaid_card', 'digital_currency', 'ticket', 'atm']) assert.ok(p.sin.includes(t), t);
  assert.ok(!p.sin.includes('bank_transfer') && !p.sin.includes('account_money')); // account_money no se puede excluir
});
test('Mercado Pago: tarjetas, efectivo y pedidos viejos siguen como estaban', async () => {
  assert.deepEqual(await preference('mercadopago', true), { total: 47100, cuotas: 3, sin: [] });
  assert.equal((await preference('credito')).cuotas, 3);
  assert.equal((await preference('debito')).cuotas, 1);
  const efectivo = await preference('efectivo');
  assert.ok(efectivo.cuotas === 1 && !efectivo.sin.includes('ticket') && efectivo.sin.includes('credit_card'));
});

test('seña: solo pedidos web viejos con retiro y transferencia', () => {
  const { oldDepositOf } = loadTs('lib/deposit.ts');
  const old = { origin: 'web', priceRules: 1, shipping: { pickup: true }, paymentMethod: 'transferencia', createdAt: '2026-12-31T12:00:00Z', total: 47100 };
  assert.equal(oldDepositOf(old), 9420);
  for (const x of [{ priceRules: 2 }, { origin: 'local' }, { shipping: { pickup: false } }, { paymentMethod: 'mercadopago' }, { createdAt: '2026-12-29T12:00:00Z' }])
    assert.equal(oldDepositOf({ ...old, ...x }), 0, JSON.stringify(x));
});
