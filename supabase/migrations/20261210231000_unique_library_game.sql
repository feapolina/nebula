-- Existing duplicates must be reconciled explicitly before applying this index.
create unique index if not exists games_user_id_rawg_id_unique
  on public.games (user_id, rawg_id);
