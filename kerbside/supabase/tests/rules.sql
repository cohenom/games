\set ON_ERROR_STOP on
create function pg_temp.act(n int) returns void language sql as
  $$ select set_config('test.uid', '00000000-0000-0000-0000-00000000000' || n, false) $$;
create function pg_temp.u(n int) returns uuid language sql as
  $$ select ('00000000-0000-0000-0000-00000000000' || n)::uuid $$;
create function pg_temp.ok(cond boolean, label text) returns void language plpgsql as
  $$ begin if cond is not true then raise exception 'FAILED: %', label; end if; raise notice 'ok - %', label; end $$;
create function pg_temp.fails(q text, want text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then
    perform pg_temp.ok(sqlerrm like '%' || want || '%', label || ' [' || sqlerrm || ']'); return;
  end;
  raise exception 'FAILED (no error): %', label;
end $$;
-- What identify-car does with the service role.
create function pg_temp.scan(owner int, brand text, model text, y int, y0 int, y1 int, val bigint, units bigint, plate text default null, hp int default 100)
returns uuid language plpgsql security definer as $$
declare s uuid;
begin
  s := public.begin_scan(pg_temp.u(owner), pg_temp.u(owner) || '/' || gen_random_uuid() || '.jpg', 100);
  update public.scans set plate = scan.plate, result = jsonb_build_object('brand', brand, 'model', model,
    'generation', null, 'year', y, 'year_from', y0, 'year_to', y1, 'categories', array['sports'],
    'value_ils', val, 'value_low_ils', val, 'value_high_ils', val, 'units_produced', units,
    'horsepower', hp, 'top_speed_kmh', null, 'fun_fact', 'fact', 'fun_fact_he', 'עובדה', 'confidence', 'high', 'source', 'photo') where id = s;
  return s;
end $$;

insert into auth.users select pg_temp.u(n) from generate_series(1, 4) n;
set role authenticated;
select pg_temp.act(1); insert into public.profiles values (pg_temp.u(1), 'ann', 'Ann');
select pg_temp.act(2); insert into public.profiles values (pg_temp.u(2), 'bob', 'Bob');
select pg_temp.act(3); insert into public.profiles values (pg_temp.u(3), 'cat', 'Cat');
select pg_temp.act(4); insert into public.profiles values (pg_temp.u(4), 'dan', 'Dan');
select pg_temp.fails($$insert into public.profiles values (pg_temp.u(1), 'evil', 'x')$$, 'row-level security', 'cannot create a profile for someone else');

-- Duplicates
select pg_temp.act(1);
select public.collect_scan(pg_temp.scan(1, 'Porsche', '911 GT3', 2022, 2021, 2024, 200000, 9000, 'AAA111', 500));
select pg_temp.fails($$select public.collect_scan(pg_temp.scan(1, 'PORSCHE', '911-GT3', 2023, 2022, 2025, 1, 1))$$, 'DUPLICATE_CAR', 'same car, different spelling and year guess, is refused');
select pg_temp.fails($$select public.collect_scan(pg_temp.scan(1, 'Fiat', '500', 2010, 2007, 2024, 1, 1000000, 'AAA111'))$$, 'DUPLICATE_CAR', 'same plate is refused');
select pg_temp.ok((select count(*) from public.cars) = 1, 'a refused plate leaves no half-saved car');
select public.collect_scan(pg_temp.scan(1, 'Porsche', '911 GT3', 2015, 2013, 2019, 130000, 12000));
select pg_temp.ok((select count(*) from public.cars) = 2, 'an older generation counts as a different car');
select pg_temp.ok((select bool_and(rarity = 'epic') from public.cars), 'rarity follows production numbers');
select pg_temp.fails($$select public.collect_scan(pg_temp.scan(2, 'Fiat', '500', 2010, 2007, 2024, 1, 1000000))$$, 'SCAN_NOT_FOUND', 'cannot collect someone else''s scan');

select pg_temp.ok((select bool_and(fun_fact_he = 'עובדה') from public.cars), 'the Hebrew fact is saved');

-- Forging
select pg_temp.fails($$insert into public.cars (owner_id) values (pg_temp.u(1))$$, 'permission denied', 'cannot insert a car directly');
select pg_temp.fails($$update public.cars set value_ils = 999999999$$, 'permission denied', 'cannot edit a value');
select pg_temp.fails($$select public.begin_scan(pg_temp.u(1), 'x', 1)$$, 'permission denied', 'cannot call server-only functions');
select pg_temp.fails($$select * from public.scans$$, 'permission denied', 'cannot read scans');

-- Privacy and friends
reset role; insert into storage.objects select 'car-photos', photo_path from public.cars; set role authenticated;
select pg_temp.act(2);
select pg_temp.ok((select count(*) from public.cars) = 0, 'strangers see no cars');
select pg_temp.ok((select count(*) from storage.objects) = 0, 'strangers see no photos');
select public.request_friend('@Ann');
select pg_temp.ok((select garage_value is null and status = 'outgoing' from public.list_friends()), 'pending request hides garage value');
select pg_temp.ok((select count(*) from public.cars) = 0, 'pending request gives no access');
select public.accept_friend(pg_temp.u(1));
select pg_temp.ok((select count(*) from public.cars) = 0, 'cannot accept your own request');
select pg_temp.fails($$select public.request_friend('nobody')$$, 'USER_NOT_FOUND', 'unknown username');
select pg_temp.fails($$select public.request_friend('bob')$$, 'THATS_YOU', 'cannot befriend yourself');
select pg_temp.act(1); select public.accept_friend(pg_temp.u(2));
select pg_temp.act(2);
select pg_temp.ok((select garage_value = 330000 and car_count = 2 and status = 'friend' from public.list_friends()), 'friend sees garage value');
select pg_temp.ok((select count(*) from storage.objects) = 2, 'friend sees photos');
select pg_temp.ok((select count(*) from public.car_plates) = 0, 'friend does not see plates');
delete from public.cars;
select pg_temp.ok((select count(*) from public.cars) = 2, 'friend cannot delete cars');

-- Groups and competitions
select public.create_group('Crew') as g \gset
select public.add_group_member(:'g', pg_temp.u(1));
select pg_temp.fails(format('select public.add_group_member(%L, pg_temp.u(3))', :'g'), 'NOT_ALLOWED', 'cannot add a non-friend');
select invite_code as code from public.list_groups() \gset
select public.collect_scan(pg_temp.scan(2, 'Ferrari', 'F40', 1990, 1987, 1992, 2500000, 1311, null, 471));
select pg_temp.act(3);
select pg_temp.fails(format('select * from public.group_leaderboard(%L, ''rarest'')', :'g'), 'NOT_ALLOWED', 'outsiders cannot read a leaderboard');
select pg_temp.fails($$select public.join_group('NOPE')$$, 'BAD_CODE', 'bad invite code');
select public.join_group(lower(:'code'));
select pg_temp.ok((select array_agg(username order by rank nulls last) = '{bob,ann,cat}' and max(rank) = 2 from public.group_leaderboard(:'g', 'garage_value')), 'garage value ranking, empty garage last and unranked');
select pg_temp.ok((select car_name = '1990 Ferrari F40' and score = 1311 from public.group_leaderboard(:'g', 'rarest') where rank = 1), 'rarest = fewest built');
select pg_temp.ok((select username = 'ann' and score = 500 from public.group_leaderboard(:'g', 'most_powerful') where rank = 1), 'most powerful');
select pg_temp.ok((select username = 'ann' and score = 2 from public.group_leaderboard(:'g', 'most_cars') where rank = 1), 'most cars');
select pg_temp.ok((select username = 'bob' and score = 1990 from public.group_leaderboard(:'g', 'oldest') where rank = 1), 'oldest');
select pg_temp.ok((select username = 'bob' and score = 2500000 from public.group_leaderboard(:'g', 'top_value') where rank = 1), 'most expensive');
select pg_temp.ok((select count(rank) = 0 and count(*) = 3 from public.group_leaderboard(:'g', 'top_value', now() + interval '1 day')), 'period filter');
select pg_temp.fails(format('select public.remove_group_member(%L, pg_temp.u(1))', :'g'), 'NOT_ALLOWED', 'members cannot kick');
-- Blocking and reporting (Cat and Bob share the group; Bob and Ann are friends)
select pg_temp.act(3);
select pg_temp.ok((select count(*) > 0 from public.cars where owner_id = pg_temp.u(2)), 'group members see each other''s cars');
select public.report_user(pg_temp.u(2)); select public.report_user(pg_temp.u(2));
select public.block_user(pg_temp.u(2));
select pg_temp.ok((select count(*) = 0 from public.cars where owner_id = pg_temp.u(2)), 'a block hides their cars from me');
select pg_temp.ok((select count(*) = 1 from public.list_blocked()), 'blocked list');
select pg_temp.fails($$select * from public.reports$$, 'permission denied', 'reports are private');
select pg_temp.act(2);
select pg_temp.ok((select count(*) = 0 from public.get_person(pg_temp.u(3))), 'a block hides me from them');
select pg_temp.fails($$select public.request_friend('cat')$$, 'USER_NOT_FOUND', 'a blocked person cannot send requests');
select pg_temp.act(3); select public.unblock_user(pg_temp.u(2));
select pg_temp.ok((select count(*) > 0 from public.cars where owner_id = pg_temp.u(2)), 'unblocking restores the view');
reset role; select pg_temp.ok((select count(*) = 1 from public.reports), 'repeat reports are merged'); set role authenticated;

select pg_temp.act(2);
select public.remove_group_member(:'g', pg_temp.u(2));
reset role;
select pg_temp.ok((select owner_id = pg_temp.u(1) from public.groups), 'ownership passes on when the owner leaves');
delete from auth.users where id = pg_temp.u(1);
select pg_temp.ok((select owner_id = pg_temp.u(3) from public.groups), 'ownership passes on when the owner deletes their account');
delete from auth.users where id = pg_temp.u(3);
select pg_temp.ok((select count(*) = 0 from public.groups), 'empty group is removed');

-- Spending cap
select public.begin_scan(pg_temp.u(4), 'x', 1);
select pg_temp.fails($$select public.begin_scan(pg_temp.u(4), 'x', 1)$$, 'SCAN_LIMIT', 'daily scan limit');
select pg_temp.ok(public.find_duplicate(pg_temp.u(2), '{"brand":"ferrari","model":"F 40","year_from":1987,"year_to":1992}', null) is not null, 'find_duplicate by model');
select pg_temp.ok(public.find_duplicate(pg_temp.u(2), '{"brand":"Fiat","model":"500","year_from":1987,"year_to":1992}', null) is null, 'find_duplicate finds nothing');
