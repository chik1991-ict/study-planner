create table if not exists public.study_handwritten_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null default '無題のノート'
    check (char_length(title) between 1 and 120),
  strokes jsonb not null default '[]'::jsonb
    check (case
      when jsonb_typeof(strokes) = 'array' then jsonb_array_length(strokes) <= 5000
      else false
    end),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists study_handwritten_notes_user_updated_idx
  on public.study_handwritten_notes (user_id, updated_at desc);

alter table public.study_handwritten_notes enable row level security;

drop policy if exists "Users manage their own handwritten notes" on public.study_handwritten_notes;
create policy "Users manage their own handwritten notes"
  on public.study_handwritten_notes for all to authenticated
  using (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2')
  with check (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2');

grant select, insert, update, delete on public.study_handwritten_notes to authenticated;

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
    and not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'study_handwritten_notes'
    ) then
    alter publication supabase_realtime add table public.study_handwritten_notes;
  end if;
end
$$;
