-- Tarjeta de débito como medio aparte: en los combos 2x1 tiene otro precio que la de crédito.
-- Va sola en su migración: un valor nuevo de un enum no se puede usar en la misma transacción que lo crea.
alter type public.payment_method add value if not exists 'debito';
