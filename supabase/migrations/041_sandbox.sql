-- 041: the sandbox. anyone can tap "try the demo" and get their own shop full of
-- realistic sample data. each visitor gets a private copy, so nobody can mess up
-- anyone else's, and it all cleans itself up after a day

-- 1. mark demo shops so we know what to clean up
alter table shops add column if not exists is_demo boolean not null default false;

-- 2. a pool of pretend customers every demo shop shares. they have no password,
-- so nobody can ever sign in as them. the blank tokens keep supabase's user list happy
insert into auth.users (instance_id, id, aud, role, email, raw_app_meta_data, raw_user_meta_data,
  created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)
select '00000000-0000-0000-0000-000000000000',
       md5('tapstack-demo-' || n)::uuid,
       'authenticated', 'authenticated',
       'demo' || lpad(n::text, 3, '0') || '@sandbox.tapstack.invalid',
       '{"provider":"email","providers":["email"]}', '{}',
       now(), now(), '', '', '', ''
from generate_series(1, 120) n
on conflict do nothing;

insert into profiles (user_id, display_name)
select md5('tapstack-demo-' || n)::uuid,
       (array['Maya','Jordan','Priya','Diego','Hana','Sam','Leo','Ava','Noah','Zoe','Kai','Lena',
              'Omar','Ivy','Ethan','Mia','Ravi','Chloe','Mateo','Nora','Theo','Aria','Jun','Ellie',
              'Marcus','Sofia','Ben','Luna','Felix','Iris','Owen','Ruby','Adam','Grace','Eli','Jade',
              'Isaac','Lily','Max','Rose'])[1 + (n - 1) % 40]
       || ' ' || substr('RLSMKTWCBPNFHGDVAJOQEYIUZX', 1 + (n * 7) % 26, 1) || '.'
from generate_series(1, 120) n
on conflict (user_id) do nothing;

-- 3. one visit: purchase stamps, plus bonus stamps if a boost was on
create or replace function demo_visit(p_card uuid, p_by uuid, p_at timestamptz, p_n int, p_bonus int default 0)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_visit uuid := gen_random_uuid();
begin
  insert into stamps (membership_id, given_by, visit_id, reason, amount, bill, created_at)
  select p_card, p_by, v_visit, 'purchase', 1,
         case when i = 1 then round((4.5 + random() * 9)::numeric, 2) end, p_at
  from generate_series(1, p_n) i;
  if p_bonus > 0 then
    insert into stamps (membership_id, given_by, visit_id, reason, amount, created_at)
    select p_card, p_by, v_visit, 'promo', 1, p_at from generate_series(1, p_bonus);
  end if;
end;
$$;
revoke execute on function demo_visit(uuid, uuid, timestamptz, int, int) from public, anon, authenticated;

-- 4. build a demo shop for whoever's signed in (they become the owner)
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
  -- busy mornings, a lunch bump, slow afternoons. closes at 6
  v_hours int[] := array[7,7,7,7,7,7,7,8,8,8,8,8,8,8,8,8,9,9,9,9,9,9,9,9,10,10,10,10,10,10,
                         11,11,11,11,11,12,12,12,12,12,12,12,13,13,13,13,14,14,15,15,16,16,17];
  v_shop uuid;
  v_promo_from date := v_today - 24;
  v_promo_to date := v_today - 17;
  c record;
  v_card uuid;
  v_kind text;
  v_day date;
  v_end date;
  v_at timestamptz;
  v_gap numeric;
  v_n int;
  v_left int;
  v_offer uuid;
  v_run int := 0;
  s record;
begin
  if v_me is null then raise exception 'Sign in first.'; end if;

  -- one demo shop per person. coming back just reopens it
  select sh.id into v_shop from shops sh join shop_members sm on sm.shop_id = sh.id
   where sm.user_id = v_me and sh.is_demo limit 1;
  if v_shop is not null then return v_shop; end if;

  insert into shops (name, category, color_hex, is_test, is_demo, address, hours, timezone)
  values ('Juniper Coffee', 'cafe', '#4E7A62', true, true, '214 Alder St, Portland', '7 AM – 6 PM daily', v_tz)
  returning id into v_shop;
  insert into shop_members (shop_id, user_id, role) values (v_shop, v_me, 'owner');
  insert into stamp_programs (shop_id, stamps_needed, reward, max_stamps_per_visit, reward_cost, spend_per_visit)
  values (v_shop, 10, 'Free latte', 5, 2.10, 6.50);

  -- a boost that already ran, so insights has something to grade
  insert into stamp_promos (shop_id, name, multiplier, starts_at, ends_at, days_of_week, start_time, end_time, audience)
  values (v_shop, 'Slow afternoon 2x', 2,
          v_promo_from::timestamp at time zone v_tz, (v_promo_to + 1)::timestamp at time zone v_tz,
          array[1,2,3,4,5], '14:00', '17:00', 'everyone');
  -- and one coming up this weekend
  insert into stamp_promos (shop_id, name, multiplier, starts_at, ends_at, audience)
  values (v_shop, 'Weekend double stamps', 2,
          (v_today + (6 - extract(isodow from v_today)::int + 7) % 7)::timestamp at time zone v_tz,
          (v_today + (6 - extract(isodow from v_today)::int + 7) % 7 + 2)::timestamp at time zone v_tz,
          'everyone');

  -- 120 customers with different habits
  for c in select u.id, row_number() over (order by u.email) as n from auth.users u
           where u.email like '%@sandbox.tapstack.invalid' loop
    v_kind := case when c.n <= 35 then 'regular' when c.n <= 65 then 'casual' when c.n <= 77 then 'drifting'
                   when c.n <= 95 then 'new' else 'once' end;
    v_day := v_today - case v_kind when 'regular' then 60 + floor(random() * 50) when 'casual' then 30 + floor(random() * 70)
                                   when 'drifting' then 60 + floor(random() * 40) when 'new' then floor(random() * 12)
                                   else 14 + floor(random() * 76) end::int;
    v_end := case when v_kind = 'drifting' then v_today - 24 - floor(random() * 14)::int else v_today end;
    v_left := case v_kind when 'new' then 1 + floor(random() * 2)::int when 'once' then 1 else 999 end;

    insert into memberships (user_id, shop_id, created_at, source)
    values (c.id, v_shop, (v_day + time '08:00') at time zone v_tz,
            (array['qr','qr','qr','nfc','nfc','app','transfer'])[1 + floor(random() * 7)::int])
    returning id into v_card;

    while v_day <= v_end and v_left > 0 loop
      v_at := (v_day + make_time(v_hours[1 + floor(random() * array_length(v_hours, 1))::int], floor(random() * 60)::int, 0)) at time zone v_tz;
      if v_at < now() then
        v_n := case when random() < 0.15 then 2 else 1 end;
        perform demo_visit(v_card, v_me, v_at, v_n, 0);
        v_left := v_left - 1;
      end if;
      v_gap := case v_kind when 'regular' then 1 + random() * 2.5 when 'casual' then 5 + random() * 10
                           when 'drifting' then 2 + random() * 4 else 3 + random() * 5 end;
      v_day := v_day + greatest(1, round(v_gap))::int;
    end loop;
  end loop;

  -- the boost worked: extra afternoon visits during it, all with bonus stamps
  for v_day in select d::date from generate_series(v_promo_from, v_promo_to, interval '1 day') d
               where extract(isodow from d) between 1 and 5 loop
    for c in select m.id from memberships m join auth.users u on u.id = m.user_id
             where m.shop_id = v_shop and u.email like '%@sandbox%' and m.created_at < v_day::timestamp at time zone v_tz
             order by random() limit 6 + floor(random() * 5)::int loop
      perform demo_visit(c.id, v_me, (v_day + make_time(14 + floor(random() * 3)::int, floor(random() * 60)::int, 0)) at time zone v_tz, 1, 1);
    end loop;
  end loop;

  -- rewards: most people redeem the visit they hit 10
  for c in select id from memberships where shop_id = v_shop loop
    v_run := 0;
    for s in select created_at, count(*) as n from stamps where membership_id = c.id
             group by visit_id, created_at order by created_at loop
      v_run := v_run + s.n;
      if v_run >= 10 and random() < 0.85 then
        insert into redemptions (membership_id, redeemed_by, stamps_used, reward, created_at)
        values (c.id, v_me, 10, 'Free latte', s.created_at + interval '1 minute');
        v_run := v_run - 10;
      end if;
    end loop;
  end loop;

  -- an offer running right now, already used a few times
  insert into offers (shop_id, name, kind, item, free_item, cost_per_use, starts_at, ends_at, audience, limit_kind)
  values (v_shop, 'Free cookie with any latte', 'addon', 'Latte', 'Cookie', 0.60,
          (v_today - 6)::timestamp at time zone v_tz, (v_today + 9)::timestamp at time zone v_tz, 'everyone', 'once')
  returning id into v_offer;
  insert into offer_uses (offer_id, membership_id, used_by, bill, created_at)
  select v_offer, m.id, v_me, round((6 + random() * 6)::numeric, 2),
         now() - (random() * interval '6 days')
  from memberships m where m.shop_id = v_shop order by random() limit 23;

  -- staff notes on a few regulars
  insert into member_profiles (membership_id, tags, note, updated_by)
  select m.id, t.tags, t.note, v_me
  from (select m.id, row_number() over (order by u.email) as n from memberships m join auth.users u on u.id = m.user_id
        where m.shop_id = v_shop) m
  join (values (1, array['Regular','Oat milk'], 'Usually gets an oat cortado before 8'),
               (2, array['Regular'], null),
               (4, array['Works nearby'], 'Orders for her whole office on Fridays'),
               (7, array['Regular','Decaf'], null)) as t(n, tags, note) on t.n = m.n;

  -- a few birthdays coming up (pretend customers only), so birthday week has someone to celebrate
  insert into birthdays (user_id, month, day)
  select md5('tapstack-demo-' || n)::uuid,
         extract(month from v_today + n % 9 + 2)::int, extract(day from v_today + n % 9 + 2)::int
  from unnest(array[3, 9, 15, 22]) n
  on conflict (user_id) do update set month = excluded.month, day = excluded.day;

  -- your own card too, so you can try the counter on yourself
  insert into memberships (user_id, shop_id, source) values (v_me, v_shop, 'app')
  returning id into v_card;
  perform demo_visit(v_card, v_me, now() - interval '9 days', 1);
  perform demo_visit(v_card, v_me, now() - interval '5 days', 2);
  perform demo_visit(v_card, v_me, now() - interval '2 days', 1);
  -- tag it so it's easy to find in customers
  insert into member_profiles (membership_id, tags, note, updated_by)
  values (v_card, array['You'], 'This is your own card. Try stamping it at the Counter.', v_me);

  -- night shift on, with last night's notes ready to read
  insert into night_shift_settings (shop_id, enabled, mode, weekly_budget) values (v_shop, true, 'suggest', 40);
  begin
    perform night_shift_plan(v_shop);
  exception when others then
    raise warning 'demo night shift skipped: %', sqlerrm;
  end;

  return v_shop;
end;
$$;
revoke execute on function create_demo_shop() from public, anon;
grant execute on function create_demo_shop() to authenticated;

-- 5. clean up: demo shops and guest accounts older than a day
create or replace function cleanup_demo()
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  delete from shops where is_demo and created_at < now() - interval '1 day';
  delete from auth.users u
   where u.is_anonymous and u.created_at < now() - interval '1 day'
     and not exists (select 1 from shop_members sm join shops sh on sh.id = sm.shop_id
                     where sm.user_id = u.id and not sh.is_demo);
end;
$$;
revoke execute on function cleanup_demo() from public, anon, authenticated;

do $$
begin
  perform cron.schedule('tapstack-demo-cleanup', '17 * * * *', 'select cleanup_demo()');
exception when others then
  raise notice 'pg_cron not on, demo cleanup not scheduled: %', sqlerrm;
end $$;

-- 6. ask uses a paid ai call, so each demo shop gets a small allowance
create table if not exists demo_asks (
  shop_id uuid not null references shops on delete cascade,
  asked_at timestamptz not null default now()
);
alter table demo_asks enable row level security; -- no policies: only the function below touches it

create or replace function demo_ask_ok(p_shop_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from shop_members where shop_id = p_shop_id and user_id = auth.uid()) then
    return false;
  end if;
  if not (select is_demo from shops where id = p_shop_id) then return true; end if; -- real shops aren't capped here
  if (select count(*) from demo_asks where shop_id = p_shop_id) >= 15 then return false; end if;
  insert into demo_asks (shop_id) values (p_shop_id);
  return true;
end;
$$;
revoke execute on function demo_ask_ok(uuid) from public, anon;
grant execute on function demo_ask_ok(uuid) to authenticated;
