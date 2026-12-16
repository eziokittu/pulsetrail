-- PulseTrail: fictional team; every demo or Google identity has a private sandbox.
begin;
create table if not exists public.employees (
  id integer primary key check (id between 1 and 20),
  name text not null, department text not null, title text not null
);
insert into public.employees(id,name,department,title) values
 (1,'Aarav Mehta','Engineering','Software Engineer'),(2,'Maya Sen','Design','Product Designer'),
 (3,'Ishaan Rao','Operations','Operations Associate'),(4,'Diya Kapoor','Engineering','QA Engineer'),
 (5,'Rohan Das','Sales','Account Executive'),(6,'Anika Shah','People','HR Associate'),
 (7,'Kabir Joshi','Operations','Logistics Coordinator'),(8,'Sara Thomas','Finance','Financial Analyst'),
 (9,'Dev Patel','Engineering','Frontend Developer'),(10,'Nisha Bhat','Design','UX Researcher'),
 (11,'Arjun Nair','Sales','Sales Associate'),(12,'Priya Roy','Finance','Accounts Associate'),
 (13,'Vikram Sethi','Engineering','Backend Developer'),(14,'Meera Bose','Operations','Project Coordinator'),
 (15,'Adi Menon','People','Talent Coordinator'),(16,'Tara Singh','Design','Visual Designer'),
 (17,'Kunal Verma','Finance','Finance Associate'),(18,'Leena Iyer','Sales','Customer Success Associate'),
 (19,'Neel Gupta','Operations','Business Analyst'),(20,'Riya Dutta','Engineering','Full Stack Developer')
on conflict (id) do nothing;
create table if not exists public.workspaces (
  id uuid primary key default gen_random_uuid(), owner_key text not null unique,
  created_at timestamptz not null default now()
);
create table if not exists public.reviews (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  employee_id integer not null references public.employees(id),
  review_month date not null check (extract(day from review_month)=1),
  output_quality smallint not null check (output_quality between 1 and 5),
  attendance smallint not null check (attendance between 1 and 5),
  teamwork smallint not null check (teamwork between 1 and 5),
  comment text not null check (char_length(trim(comment)) between 1 and 1500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique(workspace_id, employee_id, review_month)
);
create index if not exists reviews_workspace_month_idx on public.reviews(workspace_id, review_month desc);
create table if not exists public.ai_usage (
  day date not null default current_date,
  workspace_id uuid not null references public.workspaces(id) on delete cascade,
  requests integer not null default 0 check(requests >= 0),
  primary key(day, workspace_id)
);
alter table public.employees enable row level security;
alter table public.workspaces enable row level security;
alter table public.reviews enable row level security;
alter table public.ai_usage enable row level security;
revoke all on public.employees, public.workspaces, public.reviews, public.ai_usage from anon, authenticated;
grant select on public.employees to service_role;
grant select, insert on public.workspaces to service_role;
grant select, insert, update on public.reviews to service_role;
grant select, insert, update on public.ai_usage to service_role;

create or replace function public.ensure_workspace(p_owner text) returns uuid
language plpgsql security invoker set search_path = public as $$
declare wid uuid; is_new boolean := false;
begin
  insert into public.workspaces(owner_key) values (p_owner)
  on conflict (owner_key) do nothing returning id into wid;
  if wid is not null then is_new := true;
  else select id into wid from public.workspaces where owner_key=p_owner;
  end if;
  if is_new then
    insert into public.reviews(workspace_id, employee_id,review_month,output_quality,attendance,teamwork,comment,created_at,updated_at)
    select wid, e.id, (date_trunc('month', current_date) - make_interval(months=>m))::date,
      3+((e.id+m)%3), 3+((e.id+2*m)%3), 3+((e.id+3*m+1)%3),
      case (e.id+m)%4
        when 0 then 'Delivered consistent work and supported the team during a busy period. Keep documenting decisions and share progress earlier next month.'
        when 1 then 'Made steady progress on assigned tasks. Focus on anticipating blockers and confirming timelines during regular check-ins.'
        when 2 then 'Demonstrated good collaboration and reliable follow-through. Continue prioritizing quality checks before handoff.'
        else 'Contributed constructively in team discussions and met most agreed goals. Establish a clear plan for the next monthly milestone.' end,
      (date_trunc('month', current_date) - make_interval(months=>m)) + interval '3 days',
      (date_trunc('month', current_date) - make_interval(months=>m)) + interval '3 days'
    from public.employees e cross join generate_series(0,4) m
    where m>0 or e.id<=12;
  end if;
  return wid;
end $$;
revoke all on function public.ensure_workspace(text) from public, anon, authenticated;
grant execute on function public.ensure_workspace(text) to service_role;

create or replace function public.claim_ai_quota(p_workspace uuid, p_global_limit integer default 20, p_workspace_limit integer default 5)
returns boolean language plpgsql security invoker set search_path=public as $$
declare total integer; used integer;
begin
  perform pg_advisory_xact_lock(970645);
  select coalesce(sum(requests),0) into total from public.ai_usage where day=current_date;
  select coalesce((select requests from public.ai_usage where day=current_date and workspace_id=p_workspace),0) into used;
  if total >= p_global_limit or used >= p_workspace_limit then return false; end if;
  insert into public.ai_usage(day,workspace_id,requests) values (current_date,p_workspace,1)
  on conflict(day,workspace_id) do update set requests=ai_usage.requests+1;
  return true;
end $$;
revoke all on function public.claim_ai_quota(uuid,integer,integer) from public, anon, authenticated;
grant execute on function public.claim_ai_quota(uuid,integer,integer) to service_role;
commit;
