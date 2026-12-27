-- Kerbside schema.
-- Cars are only ever created by collect_scan() from a server-side scan, so nobody
-- can forge a value or rarity from the client and cheat a competition.

create schema if not exists extensions;
create extension if not exists btree_gist with schema extensions;

-- ───────────────────────── tables ─────────────────────────

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  display_name text not null check (char_length(display_name) between 1 and 40),
  created_at timestamptz not null default now()
);

create table public.scans (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  photo_path text not null,
  result jsonb,                -- filled in by the identify-car function
  plate text,
  plate_country text,
  collected_at timestamptz,
  created_at timestamptz not null default now()
);
create index scans_owner_created on public.scans (owner_id, created_at);

-- Rarity follows from how many were built, so it is the same for everyone.
create function public.rarity_for(units bigint) returns text
language sql immutable set search_path = '' as $$
  select case
    when units >= 500000 then 'common'
    when units >= 100000 then 'uncommon'
    when units >= 20000 then 'rare'
    when units >= 3000 then 'epic'
    when units >= 300 then 'legendary'
    else 'mythic'
  end
$$;

create function public.name_key(name text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(lower(name), '[^[:alnum:]]', '', 'g')
$$;

create table public.cars (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id) on delete cascade,
  photo_path text not null,
  brand text not null,
  model text not null,
  generation text,
  year int not null,
  year_from int not null,
  year_to int not null,
  categories text[] not null check (cardinality(categories) > 0),
  value_usd bigint not null check (value_usd >= 0),
  value_low_usd bigint not null,
  value_high_usd bigint not null,
  units_produced bigint not null check (units_produced > 0),
  rarity text not null generated always as (public.rarity_for(units_produced)) stored,
  horsepower int,
  top_speed_kmh int,
  fun_fact text,
  confidence text not null check (confidence in ('low', 'medium', 'high')),
  source text not null check (source in ('photo', 'registry')),
  brand_key text not null generated always as (public.name_key(brand)) stored,
  model_key text not null generated always as (public.name_key(model)) stored,
  created_at timestamptz not null default now(),
  -- "You can't have the same car twice": same brand + model with overlapping
  -- production years is the same car, even if the year was guessed differently.
  constraint cars_no_duplicates exclude using gist (
    owner_id extensions.gist_uuid_ops with operator(pg_catalog.=),
    brand_key extensions.gist_text_ops with operator(pg_catalog.=),
    model_key extensions.gist_text_ops with operator(pg_catalog.=),
    int4range(year_from, greatest(year_to, year_from + 1)) with operator(pg_catalog.&&)
  )
);
create index cars_owner_created on public.cars (owner_id, created_at desc);

-- Plates live apart from cars because only the owner may read them.
create table public.car_plates (
  car_id uuid primary key references public.cars (id) on delete cascade,
  owner_id uuid not null references public.profiles (id) on delete cascade,
  plate text not null,
  country text,
  unique (owner_id, plate)
);

create table public.friendships (
  requester_id uuid not null references public.profiles (id) on delete cascade,
  addressee_id uuid not null references public.profiles (id) on delete cascade,
  accepted_at timestamptz,
  created_at timestamptz not null default now(),
  primary key (requester_id, addressee_id),
  check (requester_id <> addressee_id)
);
-- One row per pair, whichever way round it was sent.
create unique index friendships_pair on public.friendships
  (least(requester_id, addressee_id), greatest(requester_id, addressee_id));

create table public.groups (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 40),
  invite_code text not null unique
    default upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)),
  owner_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

create table public.group_members (
  group_id uuid not null references public.groups (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  joined_at timestamptz not null default now(),
  primary key (group_id, user_id)
);
create index group_members_user on public.group_members (user_id);

-- An empty group disappears; a group whose owner left passes to its oldest member.
create function public.after_member_left() returns trigger
language plpgsql security definer set search_path = '' as $$
declare heir uuid;
begin
  select user_id into heir from public.group_members
    where group_id = old.group_id order by joined_at, user_id limit 1;
  if heir is null then
    delete from public.groups where id = old.group_id;
  else
    update public.groups set owner_id = heir
      where id = old.group_id and (owner_id is null or owner_id = old.user_id);
  end if;
  return null;
end $$;
create trigger group_member_left after delete on public.group_members
  for each row execute function public.after_member_left();

-- ───────────────────────── visibility ─────────────────────────

create function public.are_friends(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.friendships
    where accepted_at is not null
      and ((requester_id = a and addressee_id = b) or (requester_id = b and addressee_id = a))
  )
$$;

create function public.is_member(g uuid, u uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.group_members where group_id = g and user_id = u)
$$;

-- A garage is visible to its owner, their friends, and people sharing a group.
create function public.can_view(target uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select target = auth.uid()
    or public.are_friends(target, auth.uid())
    or exists (
      select 1 from public.group_members mine
      join public.group_members theirs using (group_id)
      where mine.user_id = auth.uid() and theirs.user_id = target
    )
$$;

alter table public.profiles enable row level security;
alter table public.scans enable row level security;       -- no policies: server only
alter table public.cars enable row level security;
alter table public.car_plates enable row level security;
alter table public.friendships enable row level security; -- no policies: via functions
alter table public.groups enable row level security;      -- no policies: via functions
alter table public.group_members enable row level security;

create policy "read visible profiles" on public.profiles
  for select to authenticated using (public.can_view(id));
create policy "create own profile" on public.profiles
  for insert to authenticated with check (id = auth.uid());

create policy "read visible cars" on public.cars
  for select to authenticated using (public.can_view(owner_id));
create policy "delete own cars" on public.cars
  for delete to authenticated using (owner_id = auth.uid());

create policy "read own plates" on public.car_plates
  for select to authenticated using (owner_id = auth.uid());

-- ───────────────────────── scanning ─────────────────────────

-- Called by identify-car only. The limit caps what one account can spend on AI.
create function public.begin_scan(p_owner uuid, p_path text, p_daily_limit int) returns uuid
language plpgsql security definer set search_path = '' as $$
declare new_id uuid;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_owner::text, 0));
  if (select count(*) from public.scans
      where owner_id = p_owner and created_at > now() - interval '24 hours') >= p_daily_limit then
    raise exception 'SCAN_LIMIT';
  end if;
  insert into public.scans (owner_id, photo_path) values (p_owner, p_path) returning id into new_id;
  return new_id;
end $$;

-- The car this scan would duplicate, if any. Called by identify-car only.
create function public.find_duplicate(p_owner uuid, p_car jsonb, p_plate text) returns uuid
language sql stable security definer set search_path = '' as $$
  select c.id from public.cars c
  left join public.car_plates p on p.car_id = c.id
  where c.owner_id = p_owner and (
    p.plate = p_plate
    or (c.brand_key = public.name_key(p_car->>'brand')
      and c.model_key = public.name_key(p_car->>'model')
      and int4range(c.year_from, greatest(c.year_to, c.year_from + 1)) &&
          int4range((p_car->>'year_from')::int,
                    greatest((p_car->>'year_to')::int, (p_car->>'year_from')::int + 1)))
  ) limit 1
$$;

create function public.collect_scan(p_scan uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare s public.scans; r jsonb; new_id uuid;
begin
  select * into s from public.scans
    where id = p_scan and owner_id = auth.uid() and collected_at is null and result is not null
    for update;
  if not found then raise exception 'SCAN_NOT_FOUND'; end if;
  r := s.result;
  begin
    insert into public.cars (owner_id, photo_path, brand, model, generation, year, year_from,
      year_to, categories, value_usd, value_low_usd, value_high_usd, units_produced,
      horsepower, top_speed_kmh, fun_fact, confidence, source)
    values (s.owner_id, s.photo_path, r->>'brand', r->>'model', r->>'generation',
      (r->>'year')::int, (r->>'year_from')::int, (r->>'year_to')::int,
      array(select jsonb_array_elements_text(r->'categories')),
      (r->>'value_usd')::bigint, (r->>'value_low_usd')::bigint, (r->>'value_high_usd')::bigint,
      (r->>'units_produced')::bigint, (r->>'horsepower')::int, (r->>'top_speed_kmh')::int,
      r->>'fun_fact', r->>'confidence', r->>'source')
    returning id into new_id;
    if s.plate is not null then
      insert into public.car_plates (car_id, owner_id, plate, country)
        values (new_id, s.owner_id, s.plate, s.plate_country);
    end if;
  exception when exclusion_violation or unique_violation then
    raise exception 'DUPLICATE_CAR';
  end;
  update public.scans set collected_at = now() where id = s.id;
  return new_id;
end $$;

-- ───────────────────────── people ─────────────────────────

create type public.person as (
  id uuid, username text, display_name text, garage_value bigint, car_count bigint
);

create function public.to_person(p public.profiles) returns public.person
language sql stable security definer set search_path = '' as $$
  select row(p.id, p.username, p.display_name,
    coalesce(sum(c.value_usd), 0)::bigint, count(c.id))::public.person
  from public.cars c where c.owner_id = p.id
$$;

create function public.get_person(p_user uuid) returns setof public.person
language sql stable security definer set search_path = '' as $$
  select (public.to_person(p)).* from public.profiles p
  where p.id = p_user and public.can_view(p.id)
$$;

create function public.list_friends()
returns table (id uuid, username text, display_name text, garage_value bigint, car_count bigint, status text)
language sql stable security definer set search_path = '' as $$
  -- People who have not accepted yet show a name only, not what their garage is worth.
  select p.id, p.username, p.display_name,
    case when f.accepted_at is not null then (public.to_person(p)).garage_value end,
    case when f.accepted_at is not null then (public.to_person(p)).car_count end,
    case when f.accepted_at is not null then 'friend'
         when f.requester_id = auth.uid() then 'outgoing' else 'incoming' end
  from public.friendships f
  join public.profiles p
    on p.id = case when f.requester_id = auth.uid() then f.addressee_id else f.requester_id end
  where auth.uid() in (f.requester_id, f.addressee_id)
  order by p.display_name
$$;

create function public.request_friend(p_username text) returns void
language plpgsql security definer set search_path = '' as $$
declare target uuid;
begin
  select id into target from public.profiles where username = lower(trim(leading '@' from trim(p_username)));
  if target is null then raise exception 'USER_NOT_FOUND'; end if;
  if target = auth.uid() then raise exception 'THATS_YOU'; end if;
  -- They already asked us: treat this as a yes.
  update public.friendships set accepted_at = coalesce(accepted_at, now())
    where requester_id = target and addressee_id = auth.uid();
  if not found then
    insert into public.friendships (requester_id, addressee_id) values (auth.uid(), target)
      on conflict do nothing;
  end if;
end $$;

create function public.accept_friend(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  update public.friendships set accepted_at = now()
  where requester_id = p_user and addressee_id = auth.uid() and accepted_at is null
$$;

-- Unfriend, decline, or cancel a request.
create function public.remove_friend(p_user uuid) returns void
language sql security definer set search_path = '' as $$
  delete from public.friendships
  where (requester_id = p_user and addressee_id = auth.uid())
     or (requester_id = auth.uid() and addressee_id = p_user)
$$;

-- ───────────────────────── groups ─────────────────────────

create function public.list_groups()
returns table (id uuid, name text, invite_code text, owner_id uuid, member_count bigint)
language sql stable security definer set search_path = '' as $$
  select g.id, g.name, g.invite_code, g.owner_id,
    (select count(*) from public.group_members m where m.group_id = g.id)
  from public.groups g
  where public.is_member(g.id, auth.uid()) order by g.created_at desc
$$;

create function public.create_group(p_name text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare g uuid;
begin
  insert into public.groups (name, owner_id) values (trim(p_name), auth.uid()) returning id into g;
  insert into public.group_members (group_id, user_id) values (g, auth.uid());
  return g;
end $$;

create function public.join_group(p_code text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare g uuid;
begin
  select id into g from public.groups where invite_code = upper(trim(p_code));
  if g is null then raise exception 'BAD_CODE'; end if;
  insert into public.group_members (group_id, user_id) values (g, auth.uid()) on conflict do nothing;
  return g;
end $$;

create function public.add_group_member(p_group uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not public.is_member(p_group, auth.uid()) or not public.are_friends(p_user, auth.uid()) then
    raise exception 'NOT_ALLOWED';
  end if;
  insert into public.group_members (group_id, user_id) values (p_group, p_user) on conflict do nothing;
end $$;

-- Leave, or (as the group's owner) remove someone.
create function public.remove_group_member(p_group uuid, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if p_user <> auth.uid() and not exists (
    select 1 from public.groups where id = p_group and owner_id = auth.uid()
  ) then raise exception 'NOT_ALLOWED'; end if;
  delete from public.group_members where group_id = p_group and user_id = p_user;
end $$;

-- One row per member, best first. Members with nothing to score come last with a null rank.
create function public.group_leaderboard(p_group uuid, p_metric text, p_since timestamptz default null)
returns table (rank bigint, user_id uuid, username text, display_name text, score numeric,
               car_id uuid, car_name text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not public.is_member(p_group, auth.uid()) then raise exception 'NOT_ALLOWED'; end if;
  if p_metric not in ('garage_value', 'top_value', 'rarest', 'most_cars', 'most_powerful', 'oldest') then
    raise exception 'BAD_METRIC';
  end if;
  return query
  with pool as (
    select c.* from public.cars c join public.group_members m on m.user_id = c.owner_id
    where m.group_id = p_group and (p_since is null or c.created_at >= p_since)
  ), totals as (
    select owner_id, case p_metric when 'garage_value' then sum(value_usd) else count(*) end::numeric as s,
      null::uuid as cid, null::text as cname
    from pool where p_metric in ('garage_value', 'most_cars') group by owner_id
  ), best as (
    select distinct on (x.owner_id) x.owner_id, x.s, x.id as cid,
      concat_ws(' ', x.year, x.brand, x.model) as cname
    from (
      select pool.*, case p_metric
        when 'top_value' then value_usd when 'rarest' then units_produced
        when 'most_powerful' then horsepower when 'oldest' then pool.year end::numeric as s
      from pool where p_metric not in ('garage_value', 'most_cars')
    ) x
    where x.s is not null
    -- Rarest and oldest are won by the lowest number.
    order by x.owner_id, case when p_metric in ('rarest', 'oldest') then x.s else -x.s end, x.created_at
  ), scored as (select * from totals union all select * from best)
  select case when s.s is null then null else
      rank() over (order by case when p_metric in ('rarest', 'oldest') then s.s else -s.s end nulls last) end,
    p.id, p.username, p.display_name, s.s, s.cid, s.cname
  from public.group_members m
  join public.profiles p on p.id = m.user_id
  left join scored s on s.owner_id = m.user_id
  where m.group_id = p_group
  order by 1 nulls last, p.display_name;
end $$;

-- ───────────────────────── privileges ─────────────────────────

revoke all on all tables in schema public from anon, authenticated;
grant select, insert on public.profiles to authenticated;
grant select, delete on public.cars to authenticated;
grant select on public.car_plates to authenticated;
grant all on all tables in schema public to service_role;

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on all functions in schema public to service_role;
grant execute on function
  public.can_view(uuid), public.collect_scan(uuid), public.get_person(uuid),
  public.list_friends(), public.request_friend(text), public.accept_friend(uuid),
  public.remove_friend(uuid), public.list_groups(), public.create_group(text),
  public.join_group(text), public.add_group_member(uuid, uuid),
  public.remove_group_member(uuid, uuid), public.group_leaderboard(uuid, text, timestamptz)
to authenticated;

-- ───────────────────────── photos ─────────────────────────

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('car-photos', 'car-photos', false, 5242880, array['image/jpeg']);

create policy "upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'car-photos' and split_part(name, '/', 1) = auth.uid()::text);
create policy "delete own photos" on storage.objects for delete to authenticated
  using (bucket_id = 'car-photos' and split_part(name, '/', 1) = auth.uid()::text);
-- The cars policy applies inside this subquery, so a photo is exactly as visible as its car.
create policy "read photos of visible cars" on storage.objects for select to authenticated
  using (bucket_id = 'car-photos' and (
    split_part(name, '/', 1) = auth.uid()::text
    or exists (select 1 from public.cars c where c.photo_path = objects.name)
  ));
create index cars_photo_path on public.cars (photo_path);
