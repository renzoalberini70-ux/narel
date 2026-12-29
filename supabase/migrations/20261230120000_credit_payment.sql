-- Tarjeta de crédito como medio de pago propio, separado de débito.
-- 'tarjeta' queda para los pedidos viejos (crédito o débito sin distinguir): se siguen viendo y cobrando igual.
-- Va sola en su migración: un valor nuevo de un enum no se puede usar en la misma transacción que lo crea.
alter type public.payment_method add value if not exists 'credito';
