-- Objectif Forme : une ligne par donnée (pesée, boisson, nuit, séance…), isolée par utilisateur.
create table public.records (
  user_id   uuid   not null default auth.uid() references auth.users (id) on delete cascade,
  col       text   not null check (col in ('profile','settings','weights','drinks','sleeps','days','logs','plans','moves','pains','decisions')),
  id        text   not null check (char_length(id) between 1 and 120),
  data      jsonb  not null check (pg_column_size(data) < 20000),
  at        bigint not null,                      -- horodatage de la modification côté appareil (ms)
  del       boolean not null default false,
  synced_at timestamptz not null default clock_timestamp(),
  primary key (user_id, col, id)
);
create index records_sync on public.records (user_id, synced_at);

alter table public.records enable row level security;
alter table public.records force row level security;

create policy "lecture de ses données"      on public.records for select to authenticated using (user_id = (select auth.uid()));
create policy "ajout de ses données"        on public.records for insert to authenticated with check (user_id = (select auth.uid()));
create policy "modification de ses données" on public.records for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "suppression de ses données"  on public.records for delete to authenticated using (user_id = (select auth.uid()));

revoke all on public.records from anon, public;
grant select, insert, update, delete on public.records to authenticated;

-- Envoi groupé : une version plus ancienne n'écrase jamais une plus récente. Respecte la RLS (security invoker).
create function public.push_records(items jsonb) returns void
language sql security invoker set search_path = '' as $$
  insert into public.records as r (user_id, col, id, data, at, del, synced_at)
  select auth.uid(), i->>'col', i->>'id', coalesce(i->'data', '{}'::jsonb),
         least((i->>'at')::bigint, (extract(epoch from clock_timestamp()) * 1000)::bigint + 300000),
         coalesce((i->>'del')::boolean, false), clock_timestamp()
  from jsonb_array_elements(items) i
  on conflict (user_id, col, id) do update
    set data = excluded.data, at = excluded.at, del = excluded.del, synced_at = excluded.synced_at
    where excluded.at > r.at;
$$;
revoke all on function public.push_records(jsonb) from public, anon;
grant execute on function public.push_records(jsonb) to authenticated;

-- Droit à l'effacement : supprime le compte et, par cascade, toutes ses données.
create function public.delete_account() returns void
language sql security definer set search_path = '' as $$
  delete from auth.users where id = auth.uid();
$$;
revoke all on function public.delete_account() from public, anon;
grant execute on function public.delete_account() to authenticated;
