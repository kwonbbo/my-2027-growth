-- 성장 아카이브 표 6개. '내 자산' 표는 건드리지 않습니다.
create table public.growth_habits (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (length(id) <= 150),
  goal text not null check (goal in ('health','smoke','english','reading')),
  name text not null check (length(name) between 1 and 500),
  from_date date, until_date date, sort float8 not null default 0,
  primary key (user_id, id)
);
create table public.growth_habit_logs (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  date date not null, habit_id text not null check (length(habit_id) <= 150),
  primary key (user_id, date, habit_id)
);
create table public.growth_done (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (length(id) <= 150),
  date date not null,
  goal text not null check (goal in ('health','smoke','english','reading')),
  text text not null check (length(text) between 1 and 5000),
  lesson text not null default '' check (length(lesson) <= 10000),
  recorded_at timestamptz not null default now(),
  primary key (user_id, id)
);
create table public.growth_milestones (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (length(id) <= 150),
  quarter text not null check (quarter in ('Q1','Q2','Q3','Q4')),
  goal text not null check (goal in ('health','smoke','english','reading')),
  text text not null check (length(text) between 1 and 1000),
  done boolean not null default false, done_date date, sort float8 not null default 0,
  primary key (user_id, id)
);
create table public.growth_reviews (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  id text not null check (length(id) <= 150),
  type text not null check (type in ('주간','월간')),
  period text not null default '' check (length(period) <= 200),
  date date not null,
  keep text not null default '', problem text not null default '', try text not null default '',
  recorded_at timestamptz not null default now(),
  primary key (user_id, id)
);
create table public.growth_settings (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  data jsonb not null default '{}'
);

-- 본인 기록만 읽고 쓸 수 있게 잠그고, 실시간 연동을 켭니다.
do $$
declare t text;
begin
  foreach t in array array['growth_habits','growth_habit_logs','growth_done','growth_milestones','growth_reviews','growth_settings'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "본인만" on public.%I for all to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('alter publication supabase_realtime add table public.%I', t);
  end loop;
end $$;
