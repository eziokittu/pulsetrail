-- Production workspaces. Run after schema.sql; safe to rerun.
begin;
alter table public.workspaces add column if not exists name text;
alter table public.reviews add column if not exists tone text;
alter table public.reviews add column if not exists tone_source text;
alter table public.reviews drop constraint if exists reviews_comment_check;
alter table public.reviews add constraint reviews_comment_check check(char_length(trim(comment)) <= 1500);
create table if not exists public.workspace_members (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 email text not null check(email=lower(trim(email)) and char_length(email)<=254),
 name text not null check(char_length(trim(name)) between 1 and 100),
 role text not null check(role in ('manager','employee')),
 department text not null default 'General' check(char_length(department) between 1 and 100),
 title text not null default 'Team member' check(char_length(title) between 1 and 100),
 created_at timestamptz not null default now(),
 unique(workspace_id,email), unique(workspace_id,id)
);
create index if not exists workspace_members_email_idx on public.workspace_members(email);
create table if not exists public.member_reviews (
 id uuid primary key default gen_random_uuid(),
 workspace_id uuid not null references public.workspaces(id) on delete cascade,
 employee_id uuid not null,
 review_month date not null check(extract(day from review_month)=1),
 output_quality smallint not null check(output_quality between 1 and 5),
 attendance smallint not null check(attendance between 1 and 5),
 teamwork smallint not null check(teamwork between 1 and 5),
 comment text not null default '' check(char_length(comment)<=1500),
 tone text check(tone in ('Positive','Neutral','Negative')),
 tone_source text check(tone_source in ('Gemini','Local')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 foreign key(workspace_id,employee_id) references public.workspace_members(workspace_id,id) on delete cascade,
 unique(workspace_id,employee_id,review_month)
);
create index if not exists member_reviews_workspace_month_idx on public.member_reviews(workspace_id,review_month desc);
alter table public.workspace_members enable row level security;
alter table public.member_reviews enable row level security;
revoke all on public.workspace_members,public.member_reviews from public,anon,authenticated;
grant select,insert,update,delete on public.workspace_members,public.member_reviews to service_role;
grant update,delete on public.workspaces to service_role;

-- Serialize membership changes so the five-workspace cap and last-manager rule
-- also hold for simultaneous requests. Actor is supplied only by the trusted server.
create or replace function public.manage_real_workspace(p_actor text,p_action text,p_workspace uuid default null,p_input jsonb default '{}'::jsonb)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare actor public.workspace_members%rowtype; target public.workspace_members%rowtype;
 wid uuid; addr text; item jsonb; added integer:=0; skipped integer:=0; blocked integer:=0;
 role_value text; display_value text; workspace_name text; added_emails text[] := array[]::text[];
begin
 perform pg_advisory_xact_lock(970646);
 if p_action='create' then
   workspace_name:=trim(p_input->>'name');
   if workspace_name is null or char_length(workspace_name) not between 1 and 80 then return jsonb_build_object('error','Enter a workspace name of 1–80 characters.'); end if;
   if (select count(*) from public.workspace_members where email=p_actor)>=5 then return jsonb_build_object('error','You can belong to at most five workspaces.'); end if;
   insert into public.workspaces(owner_key,name) values('real:'||gen_random_uuid()::text,workspace_name) returning id into wid;
   insert into public.workspace_members(workspace_id,email,name,role,title) values(wid,p_actor,left(coalesce(nullif(trim(p_input->>'displayName'),''),p_actor),100),'manager','Manager');
   return jsonb_build_object('workspaceId',wid);
 end if;
 select * into actor from public.workspace_members where workspace_id=p_workspace and email=p_actor;
 if actor.id is null then return jsonb_build_object('error','Workspace access denied.'); end if;
 if p_action='display-name' then
   display_value:=trim(p_input->>'name');
   if display_value is null or char_length(display_value) not between 1 and 100 then return jsonb_build_object('error','Enter a display name of 1–100 characters.'); end if;
   update public.workspace_members set name=display_value where id=actor.id;
   return jsonb_build_object('ok',true);
 end if;
 -- A member can leave only their own membership, independent of role.
 if p_action='leave' or (p_action='remove-member' and p_input->>'memberId'=actor.id::text) then
   if (select count(*) from public.workspace_members where workspace_id=p_workspace)=1 then
     if coalesce(p_input->>'confirmDelete','false')<>'true' then
       return jsonb_build_object('error','Leaving as the final member deletes this workspace. Confirm permanent deletion first.');
     end if;
     delete from public.workspaces where id=p_workspace;
     return jsonb_build_object('ok',true,'deletedWorkspace',true);
   end if;
   if actor.role='manager' and (select count(*) from public.workspace_members where workspace_id=p_workspace and role='manager')<=1 then
     return jsonb_build_object('error','Assign another manager before leaving this workspace.');
   end if;
   delete from public.workspace_members where id=actor.id;
   return jsonb_build_object('ok',true,'deletedWorkspace',false);
 end if;
 if actor.role<>'manager' then return jsonb_build_object('error','Only managers can manage this workspace.'); end if;
 if p_action='rename' then
   workspace_name:=trim(p_input->>'name');
   if workspace_name is null or char_length(workspace_name) not between 1 and 80 then return jsonb_build_object('error','Enter a workspace name of 1–80 characters.'); end if;
   update public.workspaces set name=workspace_name where id=p_workspace;
 elsif p_action='delete' then
   delete from public.workspaces where id=p_workspace;
 elsif p_action='invite' then
   role_value:=coalesce(p_input->>'role','employee');
   if role_value not in ('manager','employee') then return jsonb_build_object('error','Invalid role.'); end if;
   for item in select value from jsonb_array_elements(coalesce(p_input->'emails','[]'::jsonb)) loop
     exit when added>=10;
     addr:=lower(trim(item#>>'{}'));
     if char_length(addr)>254 or addr !~ '^[^[:space:]@,;]+@[^[:space:]@,;]+\.[^[:space:]@,;]+$' then skipped:=skipped+1;continue;end if;
     if exists(select 1 from public.workspace_members where workspace_id=p_workspace and email=addr) then skipped:=skipped+1;continue;end if;
     if (select count(*) from public.workspace_members where email=addr)>=5 then blocked:=blocked+1;continue;end if;
     insert into public.workspace_members(workspace_id,email,name,role,title) values(p_workspace,addr,left(split_part(addr,'@',1),100),role_value,case when role_value='manager' then 'Manager' else 'Team member' end);
     added:=added+1; added_emails:=array_append(added_emails,addr);
   end loop;
   return jsonb_build_object('added',added,'skipped',skipped,'blocked',blocked,'addedEmails',to_jsonb(added_emails));
 elsif p_action in ('update-member','remove-member') then
   select * into target from public.workspace_members where workspace_id=p_workspace and id=(p_input->>'memberId')::uuid;
   if target.id is null then return jsonb_build_object('error','Member not found.'); end if;
   role_value:=coalesce(p_input->>'role',target.role);
   if role_value not in ('manager','employee') then return jsonb_build_object('error','Invalid role.'); end if;
   if target.role='manager' and (p_action='remove-member' or role_value<>'manager') and (select count(*) from public.workspace_members where workspace_id=p_workspace and role='manager')<=1 then return jsonb_build_object('error','A workspace must retain at least one manager.'); end if;
   if p_action='remove-member' then delete from public.workspace_members where id=target.id;
   else
     update public.workspace_members set role=role_value,name=coalesce(nullif(trim(p_input->>'name'),''),name),department=coalesce(nullif(trim(p_input->>'department'),''),department),title=coalesce(nullif(trim(p_input->>'title'),''),title) where id=target.id;
   end if;
 else return jsonb_build_object('error','Unknown action.');
 end if;
 return jsonb_build_object('ok',true);
end $$;
revoke all on function public.manage_real_workspace(text,text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.manage_real_workspace(text,text,uuid,jsonb) to service_role;

create or replace function public.save_member_review(p_actor text,p_workspace uuid,p_review jsonb)
returns jsonb language plpgsql security invoker set search_path=public as $$
declare saved public.member_reviews%rowtype;
begin
 perform pg_advisory_xact_lock(970646);
 if not exists(select 1 from public.workspace_members where workspace_id=p_workspace and email=p_actor and role='manager') then return jsonb_build_object('error','Only managers can save reviews.'); end if;
 if not exists(select 1 from public.workspace_members where workspace_id=p_workspace and id=(p_review->>'employee_id')::uuid) then return jsonb_build_object('error','Member not found.'); end if;
 insert into public.member_reviews(workspace_id,employee_id,review_month,output_quality,attendance,teamwork,comment,tone,tone_source)
 values(p_workspace,(p_review->>'employee_id')::uuid,(p_review->>'review_month')::date,(p_review->>'output_quality')::smallint,(p_review->>'attendance')::smallint,(p_review->>'teamwork')::smallint,p_review->>'comment',p_review->>'tone',p_review->>'tone_source')
 on conflict(workspace_id,employee_id,review_month) do update set output_quality=excluded.output_quality,attendance=excluded.attendance,teamwork=excluded.teamwork,comment=excluded.comment,tone=excluded.tone,tone_source=excluded.tone_source,updated_at=now()
 returning * into saved;
 return to_jsonb(saved);
end $$;
revoke all on function public.save_member_review(text,uuid,jsonb) from public,anon,authenticated;
grant execute on function public.save_member_review(text,uuid,jsonb) to service_role;
commit;
