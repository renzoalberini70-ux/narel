// Boxy Promo, combos y prendas comunes: el sitio (lib/combos.ts) y la base tienen que dar lo mismo.
import assert from 'node:assert/strict';
import { before, describe, test } from 'node:test';
import { loadTs, testDb } from './helpers.mjs';

const { cardPrices, charge, methodPct, quoteLines } = loadTs('lib/combos.ts');
const { transferPrice } = loadTs('lib/catalog.ts');

const METHODS = ['transferencia', 'efectivo', 'debito', 'credito', 'mercadopago'];
const OFF = 0.2;
const ADMIN = '00000000-0000-0000-0000-0000000000a1';
const KEY = 'clave-de-prueba-clave-de-prueba-123456';
let db;
const q = async (sql, p) => (await db.query(sql, p)).rows;
const P = {}; // prendas de prueba, como las ve el sitio
let promos;
let mix; // combo mixto, como lo lee el sitio
let n = 0;

async function addProduct(name, price, promo) {
  const [{ id }] = await q(
    `insert into public.products (slug, name, category_id, price, active, promo_id)
     values ($1::text, $1::text, (select id from public.categories limit 1), $2, true, (select id from public.promos where slug = $3)) returning id`,
    [name, price, promo ?? null],
  );
  await q(`insert into public.product_variants (product_id, group_label, size, stock, position) values ($1, 'Talle', 'M', 99, 0)`, [id]);
  P[name] = { id, price, promoId: promo };
}

/** Lee los combos de la base y arma las prendas igual que lib/db.ts. */
async function refresh() {
  const [{ on }] = await q(`select coalesce((home_sections ->> 'promos')::boolean, true) as on from public.store_settings`);
  const rows = await q('select * from public.promos');
  promos = rows.map((p) => ({
    id: p.slug, qty: p.qty, total: +p.total, title: p.title, visible: p.active && on, fixedPrice: p.fixed_price,
    card: cardPrices(+p.total, { creditSurcharge: +p.credit_surcharge, debitSurcharge: +p.debit_surcharge }),
  }));
  const [m] = await q("select m.*, a.slug as a, b.slug as b from public.mixed_combo m join public.promos a on a.id = m.promo_a join public.promos b on b.id = m.promo_b");
  mix = m && { title: m.title, a: m.a, b: m.b, total: +m.total, card: cardPrices(+m.total, { creditSurcharge: +m.credit_surcharge, debitSurcharge: +m.debit_surcharge }), visible: m.active && on };
  for (const p of Object.values(P)) {
    const promo = rows.find((x) => x.slug === p.promoId && x.fixed_price);
    p.fixedPrice = !!promo;
    p.card = promo && cardPrices(p.price, { creditSurcharge: +promo.credit_surcharge, debitSurcharge: +promo.debit_surcharge });
  }
}

const site = (items, method, rules) =>
  charge(quoteLines(items.map(([name, qty]) => ({ key: name, qty, product: P[name] })), promos, mix), method, methodPct(method, OFF, rules), rules).products;

const newCode = () => {
  const Z = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  n++;
  return `TEST${Z[Math.floor(n / 576)]}${Z[Math.floor(n / 24) % 24]}${Z[n % 24]}A`;
};
/** `rules` 2 = la web nueva · null = la web anterior, que no manda nada. */
async function order(items, method, ship = 'retiro', rules = 2) {
  await db.exec(`update public.orders set created_at = now() - interval '1 day'`); // freno de pedidos seguidos
  const code = newCode();
  const [{ r }] = await q('select public.create_web_order($1, $2::jsonb, $3::jsonb) as r', [
    code,
    // el precio que manda el navegador se ignora
    JSON.stringify(items.map(([name, qty]) => ({ productId: P[name].id, size: 'M', qty, unitPrice: 1 }))),
    JSON.stringify({ name: 'Prueba', phone: '3425551234', paymentMethod: method, ...(rules ? { rules } : {}), shipping: { methodId: ship, address: 'a', city: 'b', province: 'c', zip: '3000' } }),
  ]);
  return r;
}
const asAdmin = () => db.exec(`set t.uid = '${ADMIN}'`);
const panel = async (id, items, method, extra = {}) =>
  (await q('select public.admin_save_order($1, $2::jsonb) as r', [
    id,
    JSON.stringify({
      origin: 'local', paymentMethod: method, rules: 2, customer: { name: 'x' }, shipping: { methodId: 'retiro' },
      items: items.map(([name, qty]) => ({ productId: P[name].id, size: 'M', qty, unitPrice: P[name].price })), ...extra,
    }),
  ]))[0].r;
const row = async (id) => (await q('select * from public.orders where id = $1', [id]))[0];
const byCode = async (code) => (await q('select * from public.orders where code = $1', [code]))[0];

/** Compara sitio y base para todos los medios de pago. */
async function same(items, msg) {
  for (const m of METHODS) assert.equal((await order(items, m)).total, site(items, m), `${msg} ${m}`);
}

before(async () => {
  db = await testDb({
    // como está hoy producción antes de estas migraciones
    '20261229140000_combo_prices.sql': `
      insert into public.promos (slug, qty, title, total, position) values
        ('baggies', 2, 'Baggies', 58000, 1), ('bermudas', 2, 'Boxy', 17999, 2), ('boxys', 2, 'Boxys', 29000, 3)
      on conflict (slug) do update set title = excluded.title, total = excluded.total;
      update public.store_settings set announcements = array['2 Baggies x $58.000', '2 Boxys x $26.000', 'Envíos a todo el país'];`,
    // un pedido hecho con la versión publicada hoy, antes de migrar
    '20261230130000_fixed_price_promos.sql': `
      insert into public.categories (slug, name) values ('test', 'Test') on conflict do nothing;
      insert into public.products (slug, name, category_id, price, active, promo_id)
        values ('vieja', 'Vieja', (select id from public.categories limit 1), 17999, true, (select id from public.promos where slug = 'boxys'));
      insert into public.orders (code, origin, payment_method, discount_pct) values ('VIEJAAAA', 'web', 'tarjeta', 0), ('VIEJACCC', 'web', 'tarjeta', 0), ('VIEJADDD', 'web', 'mercadopago', 0), ('VIEJAEEE', 'web', 'mercadopago', 0);
      insert into public.order_items (order_id, product_id, name, variant, size_label, qty, unit_price, position)
        select o.id, p.id, p.name, '', 'M', 3, 17999, 1 from public.orders o, public.products p where o.code in ('VIEJAAAA', 'VIEJADDD') and p.slug = 'vieja';
      insert into public.order_items (order_id, name, variant, size_label, qty, unit_price, position)
        select id, 'Buzo', '', 'M', 1, 38000, 1 from public.orders where code in ('VIEJACCC', 'VIEJAEEE');
      update public.promos set total = 29999 where slug = 'boxys';
      select public.order_apply_combos(id) from public.orders;
      select public.order_recalc(id) from public.orders;
      create table public.t_antes as select code, total from public.orders;`,
  });
  await db.exec(`
    insert into auth.users (id, email) values ('${ADMIN}', 'd@test.local');
    update public.profiles set role = 'admin' where id = '${ADMIN}';
    insert into public.payment_gateway_keys (key_hash) values (encode(extensions.digest('${KEY}', 'sha256'), 'hex'));
    update public.store_settings set transfer_discount = ${OFF}, free_shipping_from = 55000,
      shipping_methods = '[{"id":"retiro","label":"Retiro","price":0,"pickup":true},{"id":"envio","label":"Envío","price":5000}]';`);
  await addProduct('boxy-negra', 17999, 'boxys');
  await addProduct('boxy-blanca', 17999, 'boxys');
  await addProduct('comun', 38000);
  await addProduct('remera', 58900);
  await addProduct('baggy', 45000, 'baggies');
  await refresh();
});

describe('Boxy Promo', () => {
  // [efectivo / transferencia / Mercado Pago, débito, crédito]
  const TABLE = { 1: [17999, 19799, 24479], 2: [29999, 32999, 40799], 3: [47998, 52798, 65278], 4: [59998, 65998, 81598] };
  const MIX = { 1: [['boxy-negra', 1]], 2: [['boxy-negra', 1], ['boxy-blanca', 1]], 3: [['boxy-negra', 2], ['boxy-blanca', 1]], 4: [['boxy-negra', 1], ['boxy-blanca', 3]] };
  for (const [qty, [cash, debit, credit]] of Object.entries(TABLE))
    test(`${qty} con modelos mezclados`, async () => {
      const want = { transferencia: cash, efectivo: cash, debito: debit, credito: credit, mercadopago: cash };
      for (const m of METHODS) {
        assert.equal(site(MIX[qty], m), want[m], `sitio ${m}`);
        assert.equal((await order(MIX[qty], m)).total, want[m], `base ${m}`);
      }
    });

  test('con una prenda común: esa conserva su descuento', async () => {
    const items = [['boxy-negra', 2], ['comun', 1]];
    assert.equal((await order(items, 'transferencia')).total, 29999 + transferPrice({ price: 38000 }, OFF));
    await same(items, '2 boxys + común');
  });
});

describe('El resto de la tienda sigue igual', () => {
  test('una prenda común', async () => {
    const want = { transferencia: 30400, efectivo: 30400, debito: 38000, credito: 38000, mercadopago: 30400 };
    for (const m of METHODS) {
      assert.equal(site([['comun', 1]], m), want[m]);
      assert.equal((await order([['comun', 1]], m)).total, want[m]);
    }
  });
  test('baggies sueltas y mezclas', async () => {
    await same([['baggy', 1]], '1 baggy');
    assert.equal(site([['baggy', 1]], 'transferencia'), 36000);
    await same([['baggy', 3], ['boxy-negra', 3], ['comun', 2]], 'mezcla');
  });
});

test('envío gratis: se mira el total ya con el combo', async () => {
  // 2 boxys + 1 común = $60.399 por transferencia (gratis desde $55.000); 3 boxys = $47.998 (sueltas serían $53.997)
  assert.equal((await order([['boxy-negra', 2], ['comun', 1]], 'transferencia', 'envio')).shippingCost, 0);
  const r = await order([['boxy-negra', 3]], 'transferencia', 'envio');
  assert.deepEqual([r.shippingCost, r.total], [5000, 52998]);
  await db.exec('update public.store_settings set free_shipping_from = 50000'); // sueltas llegarían, con el combo no
  assert.equal((await order([['boxy-negra', 3]], 'transferencia', 'envio')).shippingCost, 5000);
  await db.exec('update public.store_settings set free_shipping_from = 55000');
});

test('total del pedido = lo que recibe Mercado Pago, también al cambiar el medio de pago', async () => {
  const { code } = await order([['boxy-negra', 2], ['comun', 1]], 'debito');
  const { id } = await byCode(code);
  await asAdmin();
  const want = { debito: 70999, credito: 78799, mercadopago: 60399, efectivo: 60399, transferencia: 60399 };
  // aunque después cambien los precios del combo, el pedido conserva los suyos
  await db.exec(`update public.promos set total = 35000, credit_surcharge = 0.5 where slug = 'boxys'`);
  for (const m of ['debito', 'credito', 'efectivo', 'mercadopago', 'transferencia', 'debito']) {
    await q('select public.admin_set_order_payment($1, $2)', [id, m]);
    const [{ r }] = await q('select public.gateway_order($1, $2) as r', [KEY, code]);
    assert.equal(r.total, want[m], `gateway ${m}`);
    assert.equal(+(await row(id)).total, want[m], `pedido ${m}`);
    const [{ s }] = await q('select public.web_order_status($1) as s', [code]);
    assert.equal(s.subtotal - s.comboList - s.discount + s.comboPrice + s.shippingCost, s.total, `página del pedido ${m}`);
  }
  await db.exec(`update public.promos set total = 29999, credit_surcharge = 0.36 where slug = 'boxys'`);
});

test('un pago menor al total no confirma el pedido', async () => {
  const { code } = await order([['boxy-negra', 2]], 'credito');
  const pay = (pid, amount) => q('select public.gateway_record_payment($1, $2::jsonb) as r', [KEY, JSON.stringify({ orderCode: code, providerId: pid, status: 'approved', amount })]);
  assert.equal((await pay('1', 32999))[0].r, 'esperando_pago'); // link viejo a precio de débito
  assert.equal((await pay('2', 40799))[0].r, 'pagado');
});

test('pedidos del panel', async () => {
  await asAdmin();
  for (const items of [[['boxy-negra', 1]], [['boxy-negra', 1], ['boxy-blanca', 2]], [['boxy-negra', 2], ['comun', 1]], [['baggy', 2]]])
    for (const m of METHODS) assert.equal(+(await row((await panel(null, items, m)).id)).total, site(items, m), `${JSON.stringify(items)} ${m}`);
  // editar las prendas rehace los combos
  const { id } = await panel(null, [['boxy-negra', 1]], 'credito');
  await panel(id, [['boxy-negra', 2]], 'credito');
  assert.equal(+(await row(id)).total, 40799);
  // descuento a mano: solo sobre la prenda común
  const r = await panel(null, [['boxy-negra', 1], ['comun', 1]], 'credito', { discountPct: 0.1 });
  assert.equal(+(await row(r.id)).total, 24479 + 34200);
});

describe('combo oculto o Sector 2x1 apagado', () => {
  const check = async () => {
    await refresh();
    for (const m of ['transferencia', 'efectivo', 'mercadopago']) {
      assert.equal(site([['boxy-negra', 2]], m), 35998);
      assert.equal((await order([['boxy-negra', 2]], m)).total, 35998);
    }
    await same([['boxy-negra', 3], ['comun', 1]], 'sin combo');
  };
  test('combo oculto', async () => {
    await db.exec(`update public.promos set active = false where slug = 'boxys'`);
    await check();
    // la tienda (anon) lo sigue leyendo: si no, le mostraría el 20% OFF
    await db.exec('set role anon');
    const seen = await q(`select slug, active from public.promos where slug in ('boxys', 'baggies') order by slug`);
    await db.exec('reset role');
    assert.ok(seen.some((p) => p.slug === 'boxys' && !p.active));
    await db.exec(`update public.promos set active = true where slug = 'boxys'`);
  });
  test('sector apagado', async () => {
    await db.exec(`update public.store_settings set home_sections = home_sections || '{"promos": false}'`);
    await check();
    await db.exec(`update public.store_settings set home_sections = home_sections || '{"promos": true}'`);
    await refresh();
  });
});

describe('Mercado Pago al precio de transferencia', () => {
  const gateway = async (code) => (await q('select public.gateway_order($1, $2) as r', [KEY, code]))[0].r;
  // [prendas, transferencia / Mercado Pago / efectivo, débito, crédito]
  const CASES = {
    'prenda común de $58.900': [[['remera', 1]], 47100, 58900, 58900],
    '2x1': [[['baggy', 2]], 58000, 63800, 78880],
    'precio fijo, una': [[['boxy-negra', 1]], 17999, 19799, 24479],
    'precio fijo, combo': [[['boxy-negra', 2]], 29999, 32999, 40799],
    'todo junto': [[['remera', 1], ['baggy', 2], ['boxy-negra', 2]], 47100 + 58000 + 29999, 58900 + 63800 + 32999, 58900 + 78880 + 40799],
  };
  for (const [name, [items, cash, debit, credit]] of Object.entries(CASES))
    for (const ship of ['retiro', 'envio'])
      test(`${name}, con ${ship}`, async () => {
        for (const m of METHODS) {
          const want = { debito: debit, credito: credit }[m] ?? cash;
          const shipping = ship === 'envio' && want < 55000 ? 5000 : 0;
          assert.equal(site(items, m), want, `carrito ${m}`);
          const o = await order(items, m, ship);
          assert.equal(o.total, want + shipping, `pedido ${m}`);
          const g = await gateway(o.code);
          assert.deepEqual([g.total, g.rules], [want + shipping, 2], `Mercado Pago ${m}`);
          const [{ s }] = await q('select public.web_order_status($1) as s', [o.code]);
          assert.deepEqual([s.total, s.rules], [want + shipping, 2], `página del pedido ${m}`);
        }
      });

  test('con la web anterior (no manda las reglas) sigue todo como estaba', async () => {
    const list = { remera: 58900, 'boxy-negra': 24479 };
    for (const [name, total] of Object.entries(list)) {
      const o = await order([[name, 1]], 'mercadopago', 'retiro', null);
      assert.equal(o.total, total);
      assert.equal(site([[name, 1]], 'mercadopago', 1), total);
      assert.equal((await gateway(o.code)).rules, 1);
    }
  });

  test('un pedido viejo no cambia al editarlo, y tampoco si se le toca el medio de pago', async () => {
    await asAdmin();
    for (const [items, total] of [[[['remera', 1]], 58900], [[['boxy-negra', 2]], 40799]]) {
      const { id } = await byCode((await order(items, 'mercadopago', 'retiro', null)).code);
      await panel(id, items, 'mercadopago'); // guardar sin cambiar nada (el panel nuevo manda rules: 2)
      const o = await row(id);
      assert.deepEqual([+o.total, o.payment_method, o.price_rules], [total, 'mercadopago', 1]);
      for (const m of ['transferencia', 'mercadopago']) await q('select public.admin_set_order_payment($1, $2)', [id, m]);
      assert.equal(+(await row(id)).total, total);
    }
  });

  test('pedido del panel sin medio de pago: el descuento entra al elegirlo', async () => {
    await asAdmin();
    const { id } = await panel(null, [['remera', 1]], 'a_definir');
    assert.equal(+(await row(id)).total, 58900);
    await q('select public.admin_set_order_payment($1, $2)', [id, 'mercadopago']);
    assert.equal(+(await row(id)).total, 47100);
  });
});

describe('migración', () => {
  test('los pedidos viejos conservan su total', async () => {
    const rows = await q(`select a.code, a.total as antes, o.total as ahora from public.t_antes a join public.orders o using (code)`);
    assert.equal(rows.length, 4);
    for (const { code, antes } of rows) {
      const { id } = await byCode(code);
      await db.query('select public.order_recalc($1)', [id]);
      assert.equal((await row(id)).total, antes, code);
    }
  });
  test('datos', async () => {
    const rows = await q('select slug, qty, total::int, active, fixed_price, credit_surcharge::float as c, debit_surcharge::float as d from public.promos order by position');
    const get = (s) => rows.find((r) => r.slug === s);
    assert.deepEqual(get('boxys'), { slug: 'boxys', qty: 2, total: 29999, active: true, fixed_price: true, c: 0.36, d: 0.1 });
    assert.equal(get('bermudas').active, false);
    assert.equal(get('baggies').fixed_price, false);
    const [{ a }] = await q('select announcements as a from public.store_settings');
    assert.deepEqual(a, ['2 Baggies x $58.000', '2 Boxys x $29.999', 'Envíos a todo el país']);
  });
  test('el freno de pedidos seguidos sigue en 1.500 (20261230140000)', async () => {
    const [{ src }] = await q(`select prosrc as src from pg_proc where proname = 'create_web_order'`);
    assert.match(src, /interval '10 minutes'\) >= 1500 then/);
  });
  test('la tienda no puede llamar a las funciones internas', async () => {
    await db.exec('set role anon');
    await assert.rejects(q('select public.order_apply_combos(gen_random_uuid())'), /permission/);
    await assert.rejects(q('select public.order_recalc(gen_random_uuid())'), /permission/);
    await db.exec('reset role');
  });
});

describe('combo mixto: 1 Boxy + 1 Bermuda', () => {
  const mixOn = async (on) => {
    await db.exec(`update public.mixed_combo set active = ${on}`);
    await refresh();
  };
  const cart = (boxys, bermudas, comunes = 0) => [['boxy-negra', boxys], ['bermuda', bermudas], ['comun', comunes]].filter(([, n]) => n);
  before(async () => {
    // como está producción: 2 Bermudas a $59.999, de precio fijo
    await db.exec(`update public.promos set title = 'Bermudas', total = 59999, active = true, fixed_price = true, credit_surcharge = 0.36, debit_surcharge = 0.10 where slug = 'bermudas'`);
    await addProduct('bermuda', 37999, 'bermudas');
    await refresh();
  });

  test('llega apagado, a $49.999 y con los recargos de los otros combos', async () => {
    const [m] = await q('select title, total::int, active, credit_surcharge::float as c, debit_surcharge::float as d from public.mixed_combo');
    assert.deepEqual(m, { title: 'Boxy + Bermuda', total: 49999, active: false, c: 0.36, d: 0.1 });
  });

  // [boxys, bermudas]: [sin el combo mixto, con el combo mixto] · cada uno [transferencia / Mercado Pago / efectivo, débito, crédito]
  const TABLE = [
    [1, 1, [55998, 61598, 76158], [49999, 54999, 67999]],
    [2, 1, [67998, 74798, 92478], [67998, 74798, 92478]],
    [1, 2, [77998, 85798, 106078], [77998, 85798, 106078]],
    [2, 2, [89998, 98998, 122398], [89998, 98998, 122398]],
    [3, 2, [107997, 118797, 146877], [107997, 118797, 146877]],
    [3, 1, [85997, 94597, 116957], [79998, 87998, 108798]],
    [3, 3, [145996, 160596, 198556], [139997, 153997, 190397]],
    // los combos de siempre, solos
    [2, 0, [29999, 32999, 40799], [29999, 32999, 40799]],
    [0, 2, [59999, 65999, 81599], [59999, 65999, 81599]],
  ];
  for (const on of [false, true])
    for (const [boxys, bermudas, off, mixed] of TABLE)
      for (const comunes of [0, 1])
        test(`${on ? 'prendido' : 'apagado'}: ${boxys} boxys + ${bermudas} bermudas${comunes ? ' + 1 común' : ''}`, async () => {
          await mixOn(on);
          const [cash, debit, credit] = on ? mixed : off;
          const items = cart(boxys, bermudas, comunes);
          for (const m of METHODS) {
            const want = m === 'debito' ? debit + 38000 * comunes : m === 'credito' ? credit + 38000 * comunes : cash + 30400 * comunes;
            assert.equal(site(items, m), want, `carrito ${m}`);
            const o = await order(items, m);
            assert.equal(o.total, want, `pedido ${m}`);
            const [{ r }] = await q('select public.gateway_order($1, $2) as r', [KEY, o.code]);
            assert.equal(r.total, want, `Mercado Pago ${m}`);
          }
        });

  const quoteOf = (items) => quoteLines(items.map(([name, qty]) => ({ key: name, qty, product: P[name] })), promos, mix);
  test('qué combo se muestra, y ninguna prenda cuenta dos veces', async () => {
    await mixOn(true);
    const see = (items) => {
      const c = quoteOf(items);
      return [c.applied.map((a) => `${a.sets}×${a.promo.id}`).join(' '), c.mixed?.sets ?? 0, c.units];
    };
    assert.deepEqual(see(cart(1, 1)), ['', 1, { 'boxy-negra': 1, bermuda: 1 }]);
    assert.deepEqual(see(cart(2, 1)), ['1×boxys', 0, { 'boxy-negra': 2 }]); // empate: queda el combo de siempre
    assert.deepEqual(see(cart(1, 2)), ['1×bermudas', 0, { bermuda: 2 }]);
    assert.deepEqual(see(cart(3, 1)), ['1×boxys', 1, { 'boxy-negra': 3, bermuda: 1 }]);
    await mixOn(false);
    assert.deepEqual(see(cart(1, 1)), ['', 0, {}]);
  });

  test('se apaga con el Sector 2x1 o con uno de sus combos', async () => {
    await mixOn(true);
    const off = async (a, b) => {
      await db.exec(a);
      await refresh();
      assert.equal(site(cart(1, 1), 'transferencia'), 55998);
      await same(cart(1, 1), 'apagado');
      await db.exec(b);
      await refresh();
    };
    await off(`update public.store_settings set home_sections = home_sections || '{"promos": false}'`, `update public.store_settings set home_sections = home_sections || '{"promos": true}'`);
    await off(`update public.promos set active = false where slug = 'bermudas'`, `update public.promos set active = true where slug = 'bermudas'`);
    assert.equal(site(cart(1, 1), 'transferencia'), 49999);
  });

  test('envío y panel: mismo total', async () => {
    await asAdmin();
    await mixOn(true);
    assert.equal((await order(cart(1, 1), 'mercadopago', 'envio')).total, 54999); // $49.999 + $5.000: no llega al envío gratis
    for (const m of METHODS) assert.equal(+(await row((await panel(null, cart(3, 1, 1), m)).id)).total, site(cart(3, 1, 1), m), m);
  });

  test('un pedido hecho antes no cambia al prenderlo', async () => {
    await asAdmin();
    await mixOn(false);
    const { code } = await order(cart(1, 1), 'transferencia');
    const { id } = await byCode(code);
    await mixOn(true);
    await panel(id, cart(1, 1), 'transferencia'); // editar los datos, sin tocar las prendas
    await q('select public.admin_set_order_payment($1, $2)', [id, 'mercadopago']);
    assert.equal(+(await row(id)).total, 55998);
  });

  test('al azar, con otros precios: la base da igual y es siempre lo más barato', async () => {
    await mixOn(true);
    await addProduct('boxy-cara', 21500, 'boxys');
    await addProduct('bermuda-cara', 41250, 'bermudas');
    await refresh();
    let seed = 7;
    const rnd = (k) => (seed = (seed * 16807) % 2147483647) % k;
    const names = ['boxy-negra', 'boxy-cara', 'bermuda', 'bermuda-cara', 'comun', 'baggy'];
    /** Prueba una por una todas las formas de armar combos (cuenta aparte, no usa lib/combos.ts). */
    const cheapest = (a, b) => {
      const memo = new Map();
      const go = (x, y) => {
        const k = `${x}|${y}`;
        if (memo.has(k)) return memo.get(k);
        let best = 0;
        if (x.length || y.length) {
          const [p, ...rest] = x.length ? x : y;
          const [pair, self, other] = x.length ? [29999, (r) => go(r, y), y] : [59999, (r) => go(x, r), []];
          best = p + self(rest);
          rest.forEach((_, i) => { best = Math.min(best, pair + self(rest.filter((_, j) => j !== i))); });
          other.forEach((_, i) => { best = Math.min(best, 49999 + go(rest, y.filter((_, j) => j !== i))); });
        }
        memo.set(k, best);
        return best;
      };
      return go(a, b);
    };
    for (let i = 0; i < 40; i++) {
      const items = names.map((name) => [name, rnd(4)]).filter(([, k]) => k);
      if (!items.length) continue;
      await db.exec(`update public.mixed_combo set total = 49999, credit_surcharge = ${[0.36, 0.1][rnd(2)]}, debit_surcharge = ${[0.1, 0.25][rnd(2)]}`);
      await refresh();
      await same(items, JSON.stringify(items));
      const units = (ns) => items.filter(([x]) => ns.includes(x)).flatMap(([x, k]) => Array(k).fill(P[x].price));
      assert.equal(quoteOf(items).fixedCash, cheapest(units(['boxy-negra', 'boxy-cara']), units(['bermuda', 'bermuda-cara'])), JSON.stringify(items));
    }
    await db.exec('update public.mixed_combo set credit_surcharge = 0.36, debit_surcharge = 0.1');
  });

  test('la tienda lo ve solo prendido, y no lo puede cambiar', async () => {
    await db.exec("set t.uid = ''"); // sin sesión de admin
    for (const on of [true, false]) {
      await mixOn(on);
      await db.exec('set role anon');
      const rows = await q('select title from public.mixed_combo');
      await assert.rejects(q('update public.mixed_combo set total = 1'), /permission/);
      await db.exec('reset role');
      assert.equal(rows.length, on ? 1 : 0);
    }
  });
});
