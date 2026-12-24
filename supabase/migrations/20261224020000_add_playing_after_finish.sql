alter table public.games
  add column playing_after_finish boolean not null default false,
  add constraint games_playing_after_finish_requires_finished
    check (not playing_after_finish or status = 'finished');
