-- Déjà appliqué sur le projet Supabase « Fonte » (migration poche_documents, 25 décembre 2026).
create table public.poche_documents (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  id text not null check (char_length(id) between 1 and 40),
  donnees jsonb not null check (pg_column_size(donnees) < 1000000),
  maj bigint not null,
  primary key (user_id, id)
);
comment on table public.poche_documents is 'Poche++ : projets C++ et style, un document par ligne, visibles par leur propriétaire seulement';
alter table public.poche_documents enable row level security;
revoke all on public.poche_documents from anon, authenticated;
grant select, insert, update, delete on public.poche_documents to authenticated;
create policy "poche : chacun ses documents" on public.poche_documents
  for all to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);
