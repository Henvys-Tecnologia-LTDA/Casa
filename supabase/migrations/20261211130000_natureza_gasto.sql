-- Natureza do gasto: separa quem pagou (payer, já existente) de quem o gasto pertence
-- (share_kind), para que uma compra pessoal ou um presente não virem dívida para o outro
-- no acerto do casal.
--
-- share_kind:
--   compartilhado — entra no acerto, dividido por share_a_pct/100 para a pessoa A e o
--                   resto para a pessoa B;
--   pessoal       — registra o gasto (valor, quem pagou), mas não entra no acerto;
--   presente      — idem: não entra no acerto nem aparece como gasto do outro.
--
-- share_a_pct é o percentual (0–100) do gasto compartilhado que cabe à pessoa A. O default
-- 50 faz o backfill de todo o histórico existente virar "compartilhado 50/50" (o DEFAULT de
-- uma coluna nova não reescreve as linhas já gravadas, então isso não altera o saldo atual
-- do casal) — mesmo valor que o cálculo já assumia implicitamente antes desta migration.

alter table public.items
  add column share_kind text not null default 'compartilhado'
    check (share_kind = any (array['compartilhado', 'pessoal', 'presente'])),
  add column share_a_pct numeric not null default 50
    check (share_a_pct >= 0 and share_a_pct <= 100);

alter table public.trip_costs
  add column share_kind text not null default 'compartilhado'
    check (share_kind = any (array['compartilhado', 'pessoal', 'presente'])),
  add column share_a_pct numeric not null default 50
    check (share_a_pct >= 0 and share_a_pct <= 100);

alter table public.bill_payments
  add column share_kind text not null default 'compartilhado'
    check (share_kind = any (array['compartilhado', 'pessoal', 'presente'])),
  add column share_a_pct numeric not null default 50
    check (share_a_pct >= 0 and share_a_pct <= 100);
