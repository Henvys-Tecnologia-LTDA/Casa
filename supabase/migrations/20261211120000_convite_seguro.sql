-- Convite mais seguro: código com prazo de validade, limite de tentativas por usuário
-- e teto de membros alinhado ao modelo binário do app (name_a/name_b, acerto entre a e b).
--
-- Mudança de contrato: join_household devolve NULL (sem exceção) quando o código está
-- errado, expirado ou o usuário está bloqueado por excesso de tentativas. Isso é de
-- propósito: exceção desfaz a transação inteira no Postgres, inclusive o registro da
-- tentativa — ou seja, com raise o limite nunca persistiria. O cliente foi atualizado
-- para tratar o null; versões antigas mostram um erro genérico nesses casos.
-- Casal completo continua levantando exceção (o código estava certo, nada a registrar).

-- Prazo do código: códigos já existentes ganham 7 dias a partir desta migration,
-- para não quebrar um convite em andamento; códigos novos nascem com 7 dias.
alter table public.households
  add column invite_expires_at timestamptz not null default (now() + interval '7 days');

-- Tentativas erradas por usuário (janela de 15 min; 10 erros bloqueiam por 15 min).
-- Tabela só das funções security definer: sem policy e sem grant para authenticated.
create table private.invite_attempts (
  user_id uuid primary key references auth.users(id) on delete cascade,
  failures int not null default 0,
  window_start timestamptz not null default now(),
  blocked_until timestamptz
);
alter table private.invite_attempts enable row level security;
revoke all on table private.invite_attempts from public, anon, authenticated;

create or replace function public.create_household(p_name text, p_name_a text default '', p_name_b text default '', p_display_name text default '')
returns public.households
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  h public.households;
begin
  if uid is null then
    raise exception 'Entre na sua conta primeiro.' using errcode = '28000';
  end if;
  if coalesce(trim(p_name), '') = '' then
    raise exception 'Dê um nome ao casal.' using errcode = '22023';
  end if;
  if (select count(*) from public.households x where x.created_by = uid) >= 10 then
    raise exception 'Limite de casais criados atingido.' using errcode = '54000';
  end if;
  insert into public.households (name, invite_code, invite_expires_at, name_a, name_b, created_by)
  values (
    left(trim(p_name), 80),
    private.new_invite_code(),
    now() + interval '7 days',
    left(coalesce(nullif(trim(p_name_a), ''), 'Pessoa 1'), 40),
    left(coalesce(nullif(trim(p_name_b), ''), 'Pessoa 2'), 40),
    uid
  )
  returning * into h;
  insert into public.household_members (household_id, user_id, display_name)
  values (h.id, uid, left(coalesce(trim(p_display_name), ''), 60));
  return h;
end;
$$;

create or replace function public.join_household(p_code text, p_display_name text default '')
returns public.households
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := (select auth.uid());
  h public.households;
  clean text := upper(regexp_replace(coalesce(p_code, ''), '[^A-Za-z0-9]', '', 'g'));
  att private.invite_attempts;
begin
  if uid is null then
    raise exception 'Entre na sua conta primeiro.' using errcode = '28000';
  end if;

  select * into att from private.invite_attempts a where a.user_id = uid;
  if found and att.blocked_until is not null and att.blocked_until > now() then
    return null;
  end if;

  select * into h from public.households x
   where x.invite_code = clean and x.invite_expires_at > now();
  if not found then
    -- Registra a falha (e bloqueia no limite) e devolve null: a transação confirma,
    -- então o registro fica. Não distingue código errado de expirado para quem tenta.
    insert into private.invite_attempts (user_id, failures, window_start, blocked_until)
    values (uid, 1, now(), null)
    on conflict (user_id) do update set
      failures = case when private.invite_attempts.window_start < now() - interval '15 minutes'
                      then 1 else private.invite_attempts.failures + 1 end,
      window_start = case when private.invite_attempts.window_start < now() - interval '15 minutes'
                          then now() else private.invite_attempts.window_start end,
      blocked_until = case
        when private.invite_attempts.window_start >= now() - interval '15 minutes'
         and private.invite_attempts.failures + 1 >= 10
        then now() + interval '15 minutes' else null end;
    return null;
  end if;

  -- O app inteiro é binário (a/b): um terceiro membro quebraria quem pagou/acerto/revezamento.
  if not exists (select 1 from public.household_members m where m.household_id = h.id and m.user_id = uid)
     and (select count(*) from public.household_members m where m.household_id = h.id) >= 2 then
    raise exception 'Este casal já está completo.' using errcode = '54000';
  end if;

  insert into public.household_members (household_id, user_id, display_name)
  values (h.id, uid, left(coalesce(trim(p_display_name), ''), 60))
  on conflict (household_id, user_id) do nothing;
  delete from private.invite_attempts a where a.user_id = uid;
  return h;
end;
$$;

create or replace function public.regenerate_invite(p_household uuid)
returns text
language plpgsql security definer set search_path = '' as $$
declare
  c text;
begin
  if not private.is_member(p_household) then
    raise exception 'Sem acesso a este casal.' using errcode = '42501';
  end if;
  update public.households
     set invite_code = private.new_invite_code(),
         invite_expires_at = now() + interval '7 days'
   where id = p_household
  returning invite_code into c;
  return c;
end;
$$;

revoke all on function public.create_household(text, text, text, text) from public, anon;
revoke all on function public.join_household(text, text) from public, anon;
revoke all on function public.regenerate_invite(uuid) from public, anon;
grant execute on function public.create_household(text, text, text, text) to authenticated;
grant execute on function public.join_household(text, text) to authenticated;
grant execute on function public.regenerate_invite(uuid) to authenticated;
