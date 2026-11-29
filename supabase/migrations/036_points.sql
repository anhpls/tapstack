-- 036: points for restaurants. customers earn points per dollar and pick from a ladder of rewards.
-- points ride in the same stamps ledger (one row = one visit, amount = points), so balance,
-- history, visits, deals, drift and cohorts all keep working for both kinds of shop

-- 1. how a shop's program earns
alter table stamp_programs add column if not exists earn_type text not null default 'visit'
  check (earn_type in ('visit', 'spend'));
alter table stamp_programs add column if not exists points_per_dollar int not null default 1
  check (points_per_dollar between 1 and 10);
alter table stamp_programs add column if not exists min_spend numeric(7, 2) not null default 0
  check (min_spend between 0 and 500);
alter table stamp_programs add column if not exists points_expire_months int
  check (points_expire_months in (6, 12));

-- 2. the reward ladder: 2 to 4 rewards a points customer can pick from
create table if not exists reward_levels (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  points int not null check (points between 1 and 100000),
  name text not null check (length(name) between 1 and 60),
  cost numeric(7, 2) check (cost >= 0 and cost <= 1000),
  created_at timestamptz not null default now(),
  unique (shop_id, points)
);
alter table reward_levels enable row level security;
-- customers see the ladder in the app, so anyone signed in can read it
drop policy if exists "anyone sees reward levels" on reward_levels;
create policy "anyone sees reward levels" on reward_levels for select to authenticated using (true);
drop policy if exists "managers add levels" on reward_levels;
create policy "managers add levels" on reward_levels for insert with check (is_shop_manager(shop_id));
drop policy if exists "managers edit levels" on reward_levels;
create policy "managers edit levels" on reward_levels for update using (is_shop_manager(shop_id)) with check (is_shop_manager(shop_id));
drop policy if exists "managers remove levels" on reward_levels;
create policy "managers remove levels" on reward_levels for delete using (is_shop_manager(shop_id));

-- 3. a ledger row can now hold many points, and remembers the bill it came from
alter table stamps drop constraint if exists stamps_amount_check;
alter table stamps add constraint stamps_amount_check check (amount <> 0 and amount between -100000 and 100000);
alter table stamps add column if not exists bill numeric(8, 2) check (bill >= 0);
alter table redemptions add column if not exists level_id uuid references reward_levels on delete set null;

-- 4. every receipt earns once. key = receipt number + date + total read off the paper
create table if not exists receipts (
  shop_id uuid not null references shops on delete cascade,
  receipt_key text not null check (length(receipt_key) between 3 and 200),
  membership_id uuid references memberships on delete set null,
  bill numeric(8, 2),
  created_at timestamptz not null default now(),
  primary key (shop_id, receipt_key)
);
alter table receipts enable row level security;
drop policy if exists "staff see receipts" on receipts;
create policy "staff see receipts" on receipts for select
  using (exists (select 1 from shop_members where shop_id = receipts.shop_id and user_id = auth.uid()));

-- 5. give points for a bill
create or replace function give_points(p_member_number text, p_bill numeric, p_receipt_key text default null)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card memberships%rowtype;
  v_prog stamp_programs%rowtype;
  v_base int;
  v_mult int;
  v_visit uuid := gen_random_uuid();
begin
  select * into v_card from memberships where member_number = p_member_number;
  if not found then raise exception 'No card with that number.'; end if;
  if not exists (select 1 from shop_members where shop_id = v_card.shop_id and user_id = auth.uid()) then
    raise exception 'You are not staff at this shop.';
  end if;
  if v_card.user_id = auth.uid() and not (select is_test from shops where id = v_card.shop_id) then
    raise exception 'You can''t give points to your own card.';
  end if;

  select * into v_prog from stamp_programs where shop_id = v_card.shop_id;
  if v_prog.earn_type <> 'spend' then
    raise exception 'This shop uses stamps, not points.';
  end if;
  if p_bill is null or p_bill <= 0 or p_bill > 5000 then
    raise exception 'That bill total doesn''t look right.';
  end if;
  if p_bill < v_prog.min_spend then
    raise exception 'Bills under $% don''t earn points.', v_prog.min_spend;
  end if;

  if v_prog.cooldown_minutes > 0 and exists (select 1 from stamps
       where membership_id = v_card.id and reason <> 'correction'
         and created_at > now() - make_interval(mins => v_prog.cooldown_minutes)) then
    raise exception 'This card just got points. Try again in % minute%.', v_prog.cooldown_minutes,
      case when v_prog.cooldown_minutes = 1 then '' else 's' end;
  end if;

  -- same receipt twice? the primary key stops it
  if p_receipt_key is not null then
    begin
      insert into receipts (shop_id, receipt_key, membership_id, bill)
      values (v_card.shop_id, p_receipt_key, v_card.id, p_bill);
    exception when unique_violation then
      raise exception 'This receipt already earned points.';
    end;
  end if;

  v_base := floor(p_bill * v_prog.points_per_dollar)::int;
  if v_base < 1 then raise exception 'That bill is too small to earn points.'; end if;
  v_mult := promo_multiplier(v_card);

  insert into stamps (membership_id, given_by, visit_id, reason, amount, bill)
  values (v_card.id, auth.uid(), v_visit, 'purchase', v_base, p_bill);
  if v_mult > 1 then
    insert into stamps (membership_id, given_by, visit_id, reason, amount)
    values (v_card.id, auth.uid(), v_visit, 'promo', v_base * (v_mult - 1));
  end if;

  return balance(v_card);
end;
$$;
revoke all on function give_points(text, numeric, text) from public, anon;
grant execute on function give_points(text, numeric, text) to authenticated;

-- 6. use points on one rung of the ladder
create or replace function redeem_level(p_member_number text, p_level_id uuid)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card memberships%rowtype;
  v_level reward_levels%rowtype;
begin
  select * into v_card from memberships where member_number = p_member_number;
  if not found then raise exception 'No card with that number.'; end if;
  if not exists (select 1 from shop_members where shop_id = v_card.shop_id and user_id = auth.uid()) then
    raise exception 'You are not staff at this shop.';
  end if;
  if v_card.user_id = auth.uid() and not (select is_test from shops where id = v_card.shop_id) then
    raise exception 'You can''t redeem your own card.';
  end if;
  select * into v_level from reward_levels where id = p_level_id and shop_id = v_card.shop_id;
  if not found then raise exception 'That reward isn''t on this shop''s ladder.'; end if;
  if balance(v_card) < v_level.points then
    raise exception 'Not enough points yet: % of %.', balance(v_card), v_level.points;
  end if;

  insert into redemptions (membership_id, redeemed_by, stamps_used, reward, level_id)
  values (v_card.id, auth.uid(), v_level.points, v_level.name, v_level.id);

  update redemption_requests set status = 'redeemed'
   where membership_id = v_card.id and status = 'pending' and expires_at > now();

  return balance(v_card);
end;
$$;
revoke all on function redeem_level(text, uuid) from public, anon;
grant execute on function redeem_level(text, uuid) to authenticated;

-- 7. the counter also needs: stamps or points, the deal that applies to this card right now,
-- and the note staff left. definer (with its own staff check) because the deal math reads birthdays
drop function if exists counter_card(uuid, text);
create function counter_card(p_shop_id uuid, p_member_number text)
returns table (
  member_number text,
  balance int,
  stamps_needed int,
  reward text,
  max_per_visit int,
  pending_code text,
  earn_type text,
  points_per_dollar int,
  min_spend numeric,
  membership_id uuid,
  multiplier int,
  note text
)
language plpgsql stable
security definer
set search_path = public
as $$
begin
  if not exists (select 1 from shop_members where shop_id = p_shop_id and user_id = auth.uid()) then
    raise exception 'You are not staff at this shop.';
  end if;
  return query
  select
    m.member_number,
    balance(m),
    p.stamps_needed,
    p.reward,
    p.max_stamps_per_visit,
    (select r.code from redemption_requests r
      where r.membership_id = m.id and r.status = 'pending' and r.expires_at > now()
      order by r.created_at desc limit 1),
    p.earn_type,
    p.points_per_dollar,
    p.min_spend,
    m.id,
    promo_multiplier(m),
    (select mp.note from member_profiles mp where mp.membership_id = m.id)
  from memberships m
  join stamp_programs p on p.shop_id = m.shop_id
  where m.shop_id = p_shop_id
    and m.member_number = p_member_number
    and m.hidden_at is null;
end;
$$;
revoke all on function counter_card(uuid, text) from public, anon;
grant execute on function counter_card(uuid, text) to authenticated;

-- 8. stamp shops can't be given points by accident, and points shops can't be stamped
create or replace function give_stamps(p_member_number text, p_count int default 1)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card memberships%rowtype;
  v_max int;
  v_cooldown int;
  v_multiplier int;
  v_bonus int;
  v_visit uuid := gen_random_uuid();
begin
  select * into v_card from memberships where member_number = p_member_number;
  if not found then raise exception 'No card with that number.'; end if;

  if not exists (select 1 from shop_members
                 where shop_id = v_card.shop_id and user_id = auth.uid()) then
    raise exception 'You are not staff at this shop.';
  end if;

  if v_card.user_id = auth.uid()
     and not (select is_test from shops where id = v_card.shop_id) then
    raise exception 'You can''t stamp your own card.';
  end if;

  select max_stamps_per_visit, cooldown_minutes into v_max, v_cooldown
    from stamp_programs where shop_id = v_card.shop_id;
  if (select earn_type from stamp_programs where shop_id = v_card.shop_id) = 'spend' then
    raise exception 'This shop uses points. Scan the receipt instead.';
  end if;
  if p_count < 1 or p_count > v_max then
    raise exception 'You can give 1 to % stamps per visit.', v_max;
  end if;

  if v_cooldown > 0 and exists (select 1 from stamps
             where membership_id = v_card.id
               and reason <> 'correction'
               and created_at > now() - make_interval(mins => v_cooldown)) then
    raise exception 'This card was just stamped. Try again in % minute%.', v_cooldown, case when v_cooldown = 1 then '' else 's' end;
  end if;

  v_multiplier := promo_multiplier(v_card);
  v_bonus := p_count * (v_multiplier - 1);

  insert into stamps (membership_id, given_by, visit_id, reason)
  select v_card.id, auth.uid(), v_visit, 'purchase' from generate_series(1, p_count);

  if v_bonus > 0 then
    insert into stamps (membership_id, given_by, visit_id, reason)
    select v_card.id, auth.uid(), v_visit, 'promo' from generate_series(1, v_bonus);
  end if;

  return balance(v_card);
end;
$$;

-- 9. anything that counted ledger rows now adds up amounts, so a 76 point visit counts as 76
create or replace function shop_feed(p_shop_id uuid, p_limit int default 12, p_days int default 7)
returns table (id text, kind text, member_number text, amount int, bonus int, happened_at timestamptz)
language sql stable
security invoker
set search_path = public
as $$
  select * from (
    -- one row per visit: purchase stamps + any deal bonus
    select 'v-' || coalesce(s.visit_id::text, s.id::text) as id, 'stamp' as kind, m.member_number,
           coalesce(sum(s.amount) filter (where s.reason = 'purchase'), 0)::int as amount,
           coalesce(sum(s.amount) filter (where s.reason = 'promo'), 0)::int as bonus,
           min(s.created_at) as happened_at
    from stamps s join memberships m on m.id = s.membership_id
    where m.shop_id = p_shop_id and s.reason in ('purchase', 'promo')
      and s.created_at > now() - make_interval(days => p_days)
    group by coalesce(s.visit_id::text, s.id::text), m.member_number

    union all
    -- rewards redeemed
    select 'r-' || r.id, 'reward', m.member_number, r.stamps_used, 0, r.created_at
    from redemptions r join memberships m on m.id = r.membership_id
    where m.shop_id = p_shop_id and r.created_at > now() - make_interval(days => p_days)

    union all
    -- paper cards moved over (all stamps from one transfer land at the same moment)
    select 't-' || m.id || '-' || s.created_at, 'transfer', m.member_number, count(*)::int, 0, s.created_at
    from stamps s join memberships m on m.id = s.membership_id
    where m.shop_id = p_shop_id and s.reason = 'transfer'
      and s.created_at > now() - make_interval(days => p_days)
    group by m.id, m.member_number, s.created_at

    union all
    -- new members
    select 'j-' || m.id, 'join', m.member_number, 0, 0, m.created_at
    from memberships m
    where m.shop_id = p_shop_id and m.created_at > now() - make_interval(days => p_days)
  ) feed
  order by happened_at desc
  limit p_limit;
$$;

create or replace function deal_results(p_shop_id uuid)
returns table (id uuid, name text, multiplier int, starts_at timestamptz, ends_at timestamptz,
               visits int, expected numeric, new_members int, bonus_stamps int)
language sql stable
security invoker
set search_path = public
as $$
  with v as (
    select min(s.created_at) as at
    from stamps s join memberships m on m.id = s.membership_id
    where m.shop_id = p_shop_id and s.reason = 'purchase'
    group by coalesce(s.visit_id, s.id)
  ),
  d as (
    select p.id, p.name, p.multiplier, p.starts_at, p.ends_at, least(p.ends_at, now()) as until,
           -- how many whole weeks back to shift so the comparison window never overlaps the deal
           greatest(1, ceil(extract(epoch from (least(p.ends_at, now()) - p.starts_at)) / 604800))::int as span
    from stamp_promos p
    where p.shop_id = p_shop_id and p.starts_at < now()
  )
  select d.id, d.name, d.multiplier, d.starts_at, d.ends_at,
    (select count(*)::int from v where v.at >= d.starts_at and v.at < d.until),
    (select round(count(*)::numeric / 4, 1) from v cross join generate_series(1, 4) k
      where v.at >= d.starts_at - make_interval(days => 7 * (k + d.span - 1))
        and v.at <  d.until    - make_interval(days => 7 * (k + d.span - 1))),
    (select count(*)::int from memberships m
      where m.shop_id = p_shop_id and m.created_at >= d.starts_at and m.created_at < d.until),
    (select coalesce(sum(s.amount), 0)::int from stamps s join memberships m on m.id = s.membership_id
      where m.shop_id = p_shop_id and s.reason = 'promo' and s.created_at >= d.starts_at and s.created_at < d.until)
  from d
  order by d.starts_at desc;
$$;

create or replace function member_detail(p_membership_id uuid, p_tz text default 'America/Los_Angeles')
returns jsonb
language sql stable
security invoker
set search_path = public
as $$
  with v as (
    select min(s.created_at) as at, coalesce(sum(s.amount) filter (where s.reason = 'purchase'), 0) as n
    from stamps s
    where s.membership_id = p_membership_id and s.reason in ('purchase', 'promo')
    group by coalesce(s.visit_id, s.id)
  ),
  habit as (
    select extract(isodow from at at time zone p_tz)::int as dow, extract(hour from at at time zone p_tz)::int as hour, count(*) as c
    from v group by 1, 2 order by c desc limit 1
  )
  select jsonb_build_object(
    -- visits per rolling week, oldest first, 12 weeks
    'weeks', (select jsonb_agg(cnt order by k desc) from (
      select k, (select count(*) from v where v.at > now() - make_interval(days => 7 * (k + 1)) and v.at <= now() - make_interval(days => 7 * k))::int as cnt
      from generate_series(0, 11) k) w),
    'habit', (select jsonb_build_object('dow', dow, 'hour', hour, 'times', c) from habit where c >= 3),
    'stampsPerVisit', (select round(avg(n), 1) from v where n > 0),
    'history', (select coalesce(jsonb_agg(to_jsonb(h)), '[]') from card_history(p_membership_id) h)
  );
$$;

create or replace function shop_team(p_shop_id uuid)
returns table (user_id uuid, email text, name text, role shop_role, is_you boolean, stamps_30d int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_shop_manager(p_shop_id) then
    raise exception 'Only owners and managers can see the team.';
  end if;
  return query
    select sm.user_id, u.email::text, p.display_name, sm.role, sm.user_id = auth.uid(),
           (select coalesce(sum(s.amount), 0)::int from stamps s join memberships m on m.id = s.membership_id
             where m.shop_id = p_shop_id and s.given_by = sm.user_id and s.reason = 'purchase'
               and s.created_at > now() - interval '30 days')
    from shop_members sm
    join auth.users u on u.id = sm.user_id
    left join profiles p on p.user_id = sm.user_id
    where sm.shop_id = p_shop_id
    order by sm.role, coalesce(p.display_name, u.email);
end; $$;
revoke execute on function shop_team(uuid) from public, anon;
grant execute on function shop_team(uuid) to authenticated;

-- 10. undo at the counter: takes back your own last visit or redemption on a card, within 2 minutes.
-- deletes instead of adding a correction, so a mistake never counts as a visit in the analytics
create or replace function undo_last(p_member_number text)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card memberships%rowtype;
  v_visit uuid;
  v_red uuid;
  v_visit_at timestamptz;
  v_red_at timestamptz;
begin
  select * into v_card from memberships where member_number = p_member_number;
  if not found then raise exception 'No card with that number.'; end if;
  if not exists (select 1 from shop_members where shop_id = v_card.shop_id and user_id = auth.uid()) then
    raise exception 'You are not staff at this shop.';
  end if;

  select visit_id, created_at into v_visit, v_visit_at from stamps
   where membership_id = v_card.id and given_by = auth.uid() and reason in ('purchase', 'promo')
     and visit_id is not null and created_at > now() - interval '2 minutes'
   order by created_at desc limit 1;
  select id, created_at into v_red, v_red_at from redemptions
   where membership_id = v_card.id and redeemed_by = auth.uid() and created_at > now() - interval '2 minutes'
   order by created_at desc limit 1;

  if v_visit is null and v_red is null then
    raise exception 'Nothing to undo. Undo only works for 2 minutes.';
  end if;

  -- undo whichever happened last
  if v_red is not null and (v_visit is null or v_red_at > v_visit_at) then
    delete from redemptions where id = v_red;
  else
    delete from stamps where visit_id = v_visit and membership_id = v_card.id;
    -- free up the receipt from that visit so it can be scanned again
    delete from receipts where (shop_id, receipt_key) = (
      select shop_id, receipt_key from receipts
       where membership_id = v_card.id and created_at >= v_visit_at - interval '5 seconds'
       order by created_at desc limit 1);
  end if;
  return balance(v_card);
end;
$$;
revoke all on function undo_last(text) from public, anon;
grant execute on function undo_last(text) to authenticated;

-- 11. who's waiting at the counter: people who tapped "use reward" or "verify paper card" in the app
create or replace function counter_waiting(p_shop_id uuid)
returns table (kind text, ref text, member_number text, detail int, expires_at timestamptz, created_at timestamptz)
language sql stable
security invoker
set search_path = public
as $$
  select 'redeem', r.code, m.member_number, 0, r.expires_at, r.created_at
  from redemption_requests r join memberships m on m.id = r.membership_id
  where m.shop_id = p_shop_id and r.status = 'pending' and r.expires_at > now()
  union all
  select 'transfer', t.code, null, t.claimed_stamps, t.expires_at, t.created_at
  from transfer_requests t
  where t.shop_id = p_shop_id and t.status = 'pending' and t.expires_at > now()
  order by created_at;
$$;
grant execute on function counter_waiting(uuid) to authenticated;
