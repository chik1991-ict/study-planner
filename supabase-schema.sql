create table if not exists public.study_profiles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  weekly_goal_minutes integer not null default 1200
    check (weekly_goal_minutes between 60 and 10080),
  created_at timestamptz not null default now()
);

create table if not exists public.study_tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  subject text not null check (subject in ('数学', '英語', '物理', '化学')),
  estimated_minutes integer not null default 30
    check (estimated_minutes between 1 and 1440),
  scheduled_for date not null default current_date,
  is_completed boolean not null default false,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.study_exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 160),
  exam_date date not null,
  duration_minutes integer not null default 60
    check (duration_minutes between 1 and 1440),
  exam_type text not null default 'school'
    check (exam_type in ('school', 'mock', 'other')),
  created_at timestamptz not null default now()
);

create table if not exists public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  subject text check (subject is null or subject in ('数学', '英語', '物理', '化学')),
  duration_minutes integer not null check (duration_minutes between 1 and 1440),
  started_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists public.study_books (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null check (char_length(title) between 1 and 200),
  author text not null default '',
  isbn text check (isbn is null or isbn ~ '^([0-9]{9}[0-9X]|[0-9]{13})$'),
  subject text not null default 'その他',
  page_count integer check (page_count is null or page_count between 1 and 100000),
  source text not null default 'manual'
    check (source in ('isbn', 'pdf', 'epub', 'cover', 'manual')),
  created_at timestamptz not null default now()
);

create table if not exists public.study_wbs_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  parent_id uuid,
  title text not null check (char_length(title) between 1 and 200),
  progress_percent integer not null default 0
    check (progress_percent between 0 and 100),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, user_id),
  foreign key (parent_id, user_id)
    references public.study_wbs_items (id, user_id) on delete cascade,
  check (parent_id is null or parent_id <> id)
);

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

create index if not exists study_tasks_user_schedule_idx
  on public.study_tasks (user_id, scheduled_for, created_at);
create index if not exists study_exams_user_date_idx
  on public.study_exams (user_id, exam_date);
create index if not exists study_sessions_user_started_idx
  on public.study_sessions (user_id, started_at);
create index if not exists study_books_user_created_idx
  on public.study_books (user_id, created_at desc);
create index if not exists study_wbs_items_user_parent_idx
  on public.study_wbs_items (user_id, parent_id, sort_order, created_at);
create index if not exists study_handwritten_notes_user_updated_idx
  on public.study_handwritten_notes (user_id, updated_at desc);

alter table public.study_profiles enable row level security;
alter table public.study_tasks enable row level security;
alter table public.study_exams enable row level security;
alter table public.study_sessions enable row level security;
alter table public.study_books enable row level security;
alter table public.study_wbs_items enable row level security;
alter table public.study_handwritten_notes enable row level security;

drop policy if exists "Users manage their own study profile" on public.study_profiles;
create policy "Users manage their own study profile"
  on public.study_profiles for all to authenticated
  using (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2')
  with check (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2');

drop policy if exists "Users manage their own study tasks" on public.study_tasks;
create policy "Users manage their own study tasks"
  on public.study_tasks for all to authenticated
  using (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2')
  with check (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2');

drop policy if exists "Users manage their own exams" on public.study_exams;
create policy "Users manage their own exams"
  on public.study_exams for all to authenticated
  using (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2')
  with check (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2');

drop policy if exists "Users manage their own study sessions" on public.study_sessions;
create policy "Users manage their own study sessions"
  on public.study_sessions for all to authenticated
  using (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2')
  with check (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2');

drop policy if exists "Users manage their own study books" on public.study_books;
create policy "Users manage their own study books"
  on public.study_books for all to authenticated
  using (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2')
  with check (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2');

drop policy if exists "Users manage their own WBS items" on public.study_wbs_items;
create policy "Users manage their own WBS items"
  on public.study_wbs_items for all to authenticated
  using (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2')
  with check (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2');

drop policy if exists "Users manage their own handwritten notes" on public.study_handwritten_notes;
create policy "Users manage their own handwritten notes"
  on public.study_handwritten_notes for all to authenticated
  using (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2')
  with check (auth.uid() = user_id and auth.jwt() ->> 'aal' = 'aal2');

grant select, insert, update, delete on public.study_profiles to authenticated;
grant select, insert, update, delete on public.study_tasks to authenticated;
grant select, insert, update, delete on public.study_exams to authenticated;
grant select, insert, update, delete on public.study_sessions to authenticated;
grant select, insert, update, delete on public.study_books to authenticated;
grant select, insert, update, delete on public.study_wbs_items to authenticated;
grant select, insert, update, delete on public.study_handwritten_notes to authenticated;

do $$
declare
  table_name text;
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    foreach table_name in array array['study_profiles', 'study_tasks', 'study_exams', 'study_sessions', 'study_books', 'study_wbs_items', 'study_handwritten_notes']
    loop
      if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
          and schemaname = 'public'
          and tablename = table_name
      ) then
        execute format('alter publication supabase_realtime add table public.%I', table_name);
      end if;
    end loop;
  end if;
end
$$;

create extension if not exists pg_net with schema extensions;

create or replace function public.notify_studyflow_account_issued()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  webhook_secret text;
begin
  if tg_op = 'INSERT' then
    if new.email_confirmed_at is null then
      return new;
    end if;
  elsif old.email_confirmed_at is not null or new.email_confirmed_at is null then
    return new;
  end if;

  select decrypted_secret
    into webhook_secret
    from vault.decrypted_secrets
   where name = 'studyflow_signup_webhook_secret'
   limit 1;

  if webhook_secret is null then
    raise exception 'Missing Vault secret: studyflow_signup_webhook_secret';
  end if;

  perform net.http_post(
    url := 'https://htrnsnfdvmjnqtpmggtf.supabase.co/functions/v1/signup-notifications',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || webhook_secret
    ),
    body := jsonb_build_object(
      'event', 'account_issued',
      'email', new.email,
      'user_id', new.id
    ),
    timeout_milliseconds := 5000
  );

  return new;
end;
$$;

revoke all on function public.notify_studyflow_account_issued() from public, anon, authenticated;

drop trigger if exists studyflow_account_issued_notification on auth.users;
create trigger studyflow_account_issued_notification
  after insert or update of email_confirmed_at on auth.users
  for each row
  execute function public.notify_studyflow_account_issued();
