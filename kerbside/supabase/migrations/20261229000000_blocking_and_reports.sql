-- Blocking and reporting, which the app stores expect of any app where people share photos.

create table public.blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked on public.blocks (blocked_id);

-- Read these in the Supabase dashboard. They outlive the reporter's account.
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  reported_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.blocks enable row level security;  -- no policies: via functions
alter table public.reports enable row level security; -- no policies: via functions
revoke all on public.blocks, public.reports from anon, authenticated;
grant all on public.blocks, public.reports to service_role;

create function public.is_blocked(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks
    where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a))
$$;

-- As before, but a block hides both garages from each other even inside a shared group.
create or replace function public.can_view(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select target = auth.uid() or (
    not public.is_blocked(target, auth.uid()) and (
      public.are_friends(target, auth.uid())
      or exists (
        select 1 from public.group_members mine
        join public.group_members theirs using (group_id)
        where mine.user_id = auth.uid() and theirs.user_id = target
      )
    )
  )
$$;

create or replace function public.request_friend(p_username text) returns void
language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  select id into target from public.profiles where username = lower(trim(leading '@' from trim(p_username)));
  -- A blocked person gets the same answer as for a name that doesn't exist.
  if target is null or public.is_blocked(target, auth.uid()) then raise exception 'USER_NOT_FOUND'; end if;
  if target = auth.uid() then raise exception 'THATS_YOU'; end if;
  update public.friendships set accepted_at = coalesce(accepted_at, now())
    where requester_id = target and addressee_id = auth.uid();
  if not found then
    insert into public.friendships (requester_id, addressee_id) values (auth.uid(), target)
      on conflict do nothing;
  end if;
end $$;

create function public.block_user(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.blocks (blocker_id, blocked_id) values (auth.uid(), p_user) on conflict do nothing;
  perform public.remove_friend(p_user);
end $$;

create function public.unblock_user(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.blocks where blocker_id = auth.uid() and blocked_id = p_user
$$;

create function public.list_blocked() returns table (id uuid, username text, display_name text)
language sql stable security definer set search_path = '' as $$
  select p.id, p.username, p.display_name from public.blocks b
  join public.profiles p on p.id = b.blocked_id
  where b.blocker_id = auth.uid() order by p.display_name
$$;

create function public.report_user(p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.can_view(p_user) then raise exception 'USER_NOT_FOUND'; end if;
  -- One open report a day per person is enough.
  if not exists (select 1 from public.reports where reporter_id = auth.uid()
      and reported_id = p_user and created_at > now() - interval '1 day') then
    insert into public.reports (reporter_id, reported_id) values (auth.uid(), p_user);
  end if;
end $$;

revoke execute on function public.is_blocked(uuid, uuid), public.block_user(uuid), public.unblock_user(uuid),
  public.list_blocked(), public.report_user(uuid) from public, anon, authenticated;
grant execute on function public.block_user(uuid), public.unblock_user(uuid),
  public.list_blocked(), public.report_user(uuid) to authenticated;
grant execute on all functions in schema public to service_role;
