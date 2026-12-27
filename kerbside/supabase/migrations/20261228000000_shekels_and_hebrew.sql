-- Values are now Israeli market prices in shekels, and facts come in English and Hebrew.

alter table public.cars rename column value_usd to value_ils;
alter table public.cars rename column value_low_usd to value_low_ils;
alter table public.cars rename column value_high_usd to value_high_ils;
alter table public.cars add column fun_fact_he text;

-- Any car saved before this gets a rough conversion; scanning it again gives a proper Israeli price.
update public.cars set value_ils = value_ils * 3.5, value_low_ils = value_low_ils * 3.5,
  value_high_ils = value_high_ils * 3.5;
-- Dollar scans that were never collected can't be used any more.
update public.scans set result = null where collected_at is null;

create or replace function public.collect_scan(p_scan uuid) returns uuid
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
      year_to, categories, value_ils, value_low_ils, value_high_ils, units_produced,
      horsepower, top_speed_kmh, fun_fact, fun_fact_he, confidence, source)
    values (s.owner_id, s.photo_path, r->>'brand', r->>'model', r->>'generation',
      (r->>'year')::int, (r->>'year_from')::int, (r->>'year_to')::int,
      array(select jsonb_array_elements_text(r->'categories')),
      (r->>'value_ils')::bigint, (r->>'value_low_ils')::bigint, (r->>'value_high_ils')::bigint,
      (r->>'units_produced')::bigint, (r->>'horsepower')::int, (r->>'top_speed_kmh')::int,
      r->>'fun_fact', r->>'fun_fact_he', r->>'confidence', r->>'source')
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

create or replace function public.to_person(p public.profiles) returns public.person
language sql stable security definer set search_path = '' as $$
  select row(p.id, p.username, p.display_name,
    coalesce(sum(c.value_ils), 0)::bigint, count(c.id))::public.person
  from public.cars c where c.owner_id = p.id
$$;

create or replace function public.group_leaderboard(p_group uuid, p_metric text, p_since timestamptz default null)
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
    select owner_id, case p_metric when 'garage_value' then sum(value_ils) else count(*) end::numeric as s,
      null::uuid as cid, null::text as cname
    from pool where p_metric in ('garage_value', 'most_cars') group by owner_id
  ), best as (
    select distinct on (x.owner_id) x.owner_id, x.s, x.id as cid,
      concat_ws(' ', x.year, x.brand, x.model) as cname
    from (
      select pool.*, case p_metric
        when 'top_value' then value_ils when 'rarest' then units_produced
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
