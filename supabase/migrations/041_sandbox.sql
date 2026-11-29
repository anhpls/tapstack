-- 041: demo sandbox. anyone (recruiters, people checking it out) can open a fresh demo shop
-- with ~3 months of believable history. each visitor gets their own copy, so nobody steps on
-- anyone else, and it all gets cleaned up after a day

alter table shops add column if not exists is_demo boolean not null default false;

-- 1. a pool of pretend customers every demo shop shares. no password, so nobody can sign in as them
do $$
declare
  v_names text[] := array['Maya R.','Jordan L.','Priya S.','Leo M.','Ava T.','Sam K.','Nina P.','Owen B.',
    'Chloe W.','Marcus D.','Isla F.','Ethan G.','Zoe H.','Ravi N.','Lily C.','Noah A.','Grace Y.','Diego V.',
    'Hana O.','Caleb J.','Mila E.','Theo Q.','Ruby Z.','Aiden X.','Sofia U.','Jonah I.','Elena R.','Felix S.',
    'Amara T.','Kai W.','Lucy B.','Mateo C.','Iris D.','Ben F.','Nora G.','Omar H.','Tess J.','Hugo K.',
    'June L.','Arjun M.','Cleo N.','Max P.','Lena Q.','Eli R.','Rosa S.','Finn T.','Ada V.','Remy W.'];
  i int;
  v_id uuid;
begin
  for i in 1 .. array_length(v_names, 1) loop
    v_id := md5('tapstack-demo-' || i)::uuid; -- same ids every time, so re-running is safe
    insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data,
                            created_at, updated_at, confirmation_token, recovery_token,
                            email_change_token_new, email_change)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
            format('demo%s@sandbox.tapstack.invalid', lpad(i::text, 2, '0')),
            '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '')
    on conflict (id) do nothing;
    insert into profiles (user_id, display_name) values (v_id, v_names[i]) on conflict (user_id) do nothing;
  end loop;
end $$;

-- 2. one visit: the stamps, plus bonus ones if a 2x boost was on. internal only
create or replace function demo_visit(p_member uuid, p_at timestamptz, p_by uuid, p_n int, p_mult int)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare v_visit uuid := gen_random_uuid();
begin
  insert into stamps (membership_id, given_by, visit_id, reason, amount, bill, created_at)
  select p_member, p_by, v_visit, 'purchase', 1, round((4 + random() * 9)::numeric, 2), p_at
  from generate_series(1, p_n);
  if p_mult > 1 then
    insert into stamps (membership_id, given_by, visit_id, reason, amount, created_at)
    select p_member, p_by, v_visit, 'promo', 1, p_at from generate_series(1, p_n * (p_mult - 1));
  end if;
end;
$$;
revoke execute on function demo_visit(uuid, timestamptz, uuid, int, int) from public, anon, authenticated;

-- 3. build a demo shop for whoever's signed in (a guest account from the demo button)
create or replace function create_demo_shop()
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_me uuid := auth.uid();
  v_tz text := 'America/Los_Angeles';
  v_today date := (now() at time zone v_tz)::date;
  -- when people come in. busy mornings, lunch bump, sleepy afternoon
  v_hours int[] := array[7,7,7,7,7,7,7,7,8,8,8,8,8,8,8,8,8,8,8,8,9,9,9,9,9,9,9,9,9,9,9,9,
                         10,10,10,10,10,10,10,10,10,11,11,11,11,11,11,12,12,12,12,12,12,12,12,
                         13,13,13,13,13,13,13,14,14,14,15,15,15,16,16,16,17,17];
  v_shop uuid;
  v_promo_from date := v_today - 24;
  v_promo_to date := v_today - 18;
  v_offer uuid;
  c record;
  v_m uuid;
  v_kind text;
  v_day date;
  v_end date;
  v_at timestamptz;
  v_gap numeric;
  v_left int;
  v_mult int;
  v_run int;
  s record;
  i int;
begin
  if v_me is null then raise exception 'Sign in first.'; end if;

  -- already have one? just go back to it
  select sm.shop_id into v_shop from shop_members sm join shops sh on sh.id = sm.shop_id
  where sm.user_id = v_me and sh.is_demo limit 1;
  if v_shop is not null then return v_shop; end if;

  insert into shops (name, category, color_hex, is_test, is_demo, address, hours, timezone, created_at)
  values ('Juniper Coffee', 'cafe', '#5F7F6A', true, true, '418 Alder St, Portland', '7 AM – 6 PM', v_tz, now() - interval '120 days')
  returning id into v_shop;
  insert into shop_members (shop_id, user_id, role) values (v_shop, v_me, 'owner');
  insert into stamp_programs (shop_id, stamps_needed, reward, max_stamps_per_visit, reward_cost, spend_per_visit)
  values (v_shop, 10, 'Free latte', 5, 2.10, 6.50);

  -- a finished boost (so deal results have something to show) and one coming up this weekend
  insert into stamp_promos (shop_id, name, multiplier, starts_at, ends_at, days_of_week, start_time, end_time, audience)
  values (v_shop, 'Slow afternoon 2x', 2, (v_promo_from::timestamp) at time zone v_tz,
          ((v_promo_to + 1)::timestamp) at time zone v_tz, array[1,2,3,4,5], '14:00', '17:00', 'everyone');
  insert into stamp_promos (shop_id, name, multiplier, starts_at, ends_at, audience)
  values (v_shop, 'Weekend double stamps', 2,
          ((v_today + (6 - extract(isodow from v_today)::int + 7) % 7 + 0)::timestamp) at time zone v_tz,
          ((v_today + (6 - extract(isodow from v_today)::int + 7) % 7 + 2)::timestamp) at time zone v_tz, 'everyone');

  -- the pretend customers, each with a habit
  for c in select u.id, row_number() over (order by u.email) as n
           from auth.users u where u.email like 'demo%@sandbox.tapstack.invalid' loop
    v_kind := case when c.n <= 10 then 'regular' when c.n <= 24 then 'casual' when c.n <= 31 then 'drifting'
                   when c.n <= 38 then 'new' else 'once' end;
    v_day := v_today - case v_kind when 'regular' then 70 + floor(random() * 40) when 'casual' then 30 + floor(random() * 70)
                                   when 'drifting' then 60 + floor(random() * 40) when 'new' then floor(random() * 12)
                                   else 14 + floor(random() * 76) end::int;
    v_end := case when v_kind = 'drifting' then v_today - 24 - floor(random() * 14)::int else v_today end;
    v_left := case v_kind when 'new' then 1 + floor(random() * 2)::int when 'once' then 1 else 1000 end;

    insert into memberships (user_id, shop_id, created_at, source)
    values (c.id, v_shop, (v_day::timestamp + interval '8 hours') at time zone v_tz,
            (array['nfc','qr','qr','app','staff'])[1 + floor(random() * 5)::int])
    returning id into v_m;

    while v_day <= v_end and v_left > 0 loop
      v_at := (v_day::timestamp + make_interval(hours => v_hours[1 + floor(random() * array_length(v_hours, 1))::int],
                                                 mins => floor(random() * 60)::int)) at time zone v_tz;
      if v_at < now() then
        perform demo_visit(v_m, v_at, v_me, case when random() < 0.15 then 2 else 1 end, 1);
        v_left := v_left - 1;
      end if;
      v_gap := case v_kind when 'regular' then 2 + random() * 3 when 'drifting' then 3 + random() * 4
                           else 6 + random() * 10 end;
      v_day := v_day + ceil(v_gap)::int;
    end loop;

    -- a few notes staff left
    if c.n in (1, 3, 6) then
      insert into member_profiles (membership_id, tags, note, updated_by)
      values (v_m, case c.n when 1 then array['Oat milk','Regular'] when 3 then array['Works nearby'] else array['Decaf'] end,
              case c.n when 1 then 'Likes the window seat' else null end, v_me);
    end if;
  end loop;

  -- the boost week brought people in on slow afternoons
  for v_day in select d::date from generate_series(v_promo_from, v_promo_to, '1 day') d
               where extract(isodow from d) between 1 and 5 loop
    for c in select m.id from memberships m where m.shop_id = v_shop and m.user_id <> v_me
             order by random() limit 3 + floor(random() * 4)::int loop
      v_at := (v_day::timestamp + make_interval(hours => 14 + floor(random() * 3)::int, mins => floor(random() * 60)::int)) at time zone v_tz;
      perform demo_visit(c.id, v_at, v_me, 1, 2);
    end loop;
  end loop;
  -- regular visits that landed in the boost window get their bonus too
  insert into stamps (membership_id, given_by, visit_id, reason, amount, created_at)
  select s2.membership_id, v_me, s2.visit_id, 'promo', 1, s2.created_at
  from stamps s2 join memberships m on m.id = s2.membership_id
  where m.shop_id = v_shop and s2.reason = 'purchase'
    and (s2.created_at at time zone v_tz)::date between v_promo_from and v_promo_to
    and extract(isodow from s2.created_at at time zone v_tz) between 1 and 5
    and (s2.created_at at time zone v_tz)::time between '14:00' and '17:00'
    and not exists (select 1 from stamps p where p.visit_id = s2.visit_id and p.reason = 'promo');

  -- cash in rewards along the way (most people redeem as soon as they can)
  for c in select m.id from memberships m where m.shop_id = v_shop loop
    v_run := 0;
    for s in select st.created_at from stamps st where st.membership_id = c.id order by st.created_at loop
      v_run := v_run + 1;
      if v_run >= 10 and random() < 0.85 then
        insert into redemptions (membership_id, redeemed_by, stamps_used, reward, created_at)
        values (c.id, v_me, 10, 'Free latte', s.created_at + interval '1 minute');
        v_run := v_run - 10;
      end if;
    end loop;
  end loop;

  -- a live offer people are already using
  insert into offers (shop_id, name, kind, item, free_item, cost_per_use, starts_at, ends_at, audience, limit_kind)
  values (v_shop, 'Free cookie with any latte', 'addon', 'Latte', 'Cookie', 0.60,
          ((v_today - 6)::timestamp) at time zone v_tz, ((v_today + 9)::timestamp) at time zone v_tz, 'everyone', 'once')
  returning id into v_offer;
  insert into offer_uses (offer_id, membership_id, used_by, bill, created_at)
  select v_offer, x.id, v_me, round((6 + random() * 6)::numeric, 2),
         now() - make_interval(hours => 2 + floor(random() * 140)::int)
  from (select m.id from memberships m where m.shop_id = v_shop and m.user_id <> v_me order by random() limit 9) x;

  -- a few birthdays coming up (shops only ever see "it's their birthday week")
  i := 0;
  for c in select m.user_id from memberships m where m.shop_id = v_shop and m.user_id <> v_me order by random() limit 4 loop
    i := i + 1;
    insert into birthdays (user_id, month, day)
    values (c.user_id, extract(month from v_today + i * 2)::int, extract(day from v_today + i * 2)::int)
    on conflict (user_id) do update set month = excluded.month, day = excluded.day;
  end loop;

  -- your own card, so you can try the counter on yourself (test shops allow it)
  insert into memberships (user_id, shop_id, source) values (v_me, v_shop, 'app')
  on conflict (user_id, shop_id) do nothing returning id into v_m;
  if v_m is not null then
    perform demo_visit(v_m, now() - interval '3 days', v_me, 3, 1);
    perform demo_visit(v_m, now() - interval '1 day', v_me, 4, 1);
  end if;

  -- night shift on, with last night's notes ready
  insert into night_shift_settings (shop_id, enabled, mode, weekly_budget) values (v_shop, true, 'suggest', 40);
  begin
    perform night_shift_plan(v_shop);
  exception when others then null; -- a demo without notes is better than no demo
  end;

  return v_shop;
end;
$$;
revoke execute on function create_demo_shop() from public, anon;
grant execute on function create_demo_shop() to authenticated;

-- 4. clean up demo shops and guest accounts after a day
create or replace function cleanup_demo()
returns void
language sql
security definer
set search_path = public
as $$
  delete from shops where is_demo and created_at < now() - interval '121 days'; -- demo shops are backdated 120 days
  delete from auth.users u
  where u.is_anonymous and u.created_at < now() - interval '1 day'
    and not exists (select 1 from shop_members sm where sm.user_id = u.id); -- their demo shop goes first
$$;
revoke execute on function cleanup_demo() from public, anon, authenticated;

do $$
begin
  perform cron.schedule('tapstack-demo-cleanup', '17 * * * *', 'select cleanup_demo()');
exception when others then
  raise notice 'pg_cron not on, demo cleanup not scheduled';
end $$;
