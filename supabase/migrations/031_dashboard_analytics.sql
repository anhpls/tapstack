-- analytics for the overview + insights pages. everything here only reads,
-- and runs as the signed in user (security invoker), so staff read rules still apply

-- 1. feed: add how many days back to look, so the activity page can show history
drop function if exists shop_feed(uuid, int);
create function shop_feed(p_shop_id uuid, p_limit int default 12, p_days int default 7)
returns table (id text, kind text, member_number text, amount int, bonus int, happened_at timestamptz)
language sql stable
security invoker
set search_path = public
as $$
  select * from (
    -- one row per visit: purchase stamps + any deal bonus
    select 'v-' || coalesce(s.visit_id::text, s.id::text) as id, 'stamp' as kind, m.member_number,
           (count(*) filter (where s.reason = 'purchase'))::int as amount,
           (count(*) filter (where s.reason = 'promo'))::int as bonus,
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

-- 2. today vs the same weekday over the last 4 weeks, hour by hour (in the shop's timezone)
create or replace function today_vs_typical(p_shop_id uuid, p_tz text default 'America/Los_Angeles')
returns table (hour int, today int, typical numeric, low int, high int)
language sql stable
security invoker
set search_path = public
as $$
  with visits as (
    select min(s.created_at) at time zone p_tz as t
    from stamps s join memberships m on m.id = s.membership_id
    where m.shop_id = p_shop_id and s.reason = 'purchase'
      and s.created_at > now() - interval '30 days'
    group by coalesce(s.visit_id, s.id)
  ),
  -- k = 0 is today, 1..4 are the same weekday 1..4 weeks ago
  days as (select k, (now() at time zone p_tz)::date - 7 * k as d from generate_series(0, 4) k),
  counts as (
    select days.k, h.h,
           (select count(*) from visits where visits.t::date = days.d and extract(hour from visits.t) = h.h)::int as n
    from days cross join generate_series(0, 23) as h(h)
  )
  select h, max(n) filter (where k = 0), round(avg(n) filter (where k > 0), 2),
         min(n) filter (where k > 0), max(n) filter (where k > 0)
  from counts group by h order by h;
$$;

-- 3. regulars who've gone quiet: 3+ visits and now way past their usual gap
create or replace function drift_candidates(p_shop_id uuid, p_limit int default 20)
returns table (member_number text, visits int, avg_gap_days numeric, days_since int, balance int, stamps_needed int)
language sql stable
security invoker
set search_path = public
as $$
  with v as (
    select s.membership_id, min(s.created_at) as at
    from stamps s join memberships m on m.id = s.membership_id
    where m.shop_id = p_shop_id and m.hidden_at is null and s.reason = 'purchase'
    group by s.membership_id, coalesce(s.visit_id, s.id)
  ),
  per as (
    select membership_id, count(*)::int as visits,
           extract(epoch from (max(at) - min(at))) / 86400 / (count(*) - 1) as avg_gap,
           extract(epoch from (now() - max(at))) / 86400 as since
    from v group by membership_id having count(*) >= 3
  )
  select m.member_number, per.visits, round(per.avg_gap::numeric, 1), floor(per.since)::int, balance(m), p.stamps_needed
  from per
  join memberships m on m.id = per.membership_id
  join stamp_programs p on p.shop_id = m.shop_id
  where per.since > greatest(7, per.avg_gap * 2) -- at least a week, and twice their normal gap
    and per.since < 90 -- after 3 months they're gone, not drifting
  order by per.since / greatest(per.avg_gap, 1) desc
  limit p_limit;
$$;

-- 4. how each deal did vs the same days and hours in the 4 weeks before it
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
    (select count(*)::int from stamps s join memberships m on m.id = s.membership_id
      where m.shop_id = p_shop_id and s.reason = 'promo' and s.created_at >= d.starts_at and s.created_at < d.until)
  from d
  order by d.starts_at desc;
$$;

-- 5. where members come from. old rows don't know, so they stay null ("not tracked yet")
alter table memberships add column if not exists source text
  check (source in ('nfc', 'qr', 'transfer', 'app', 'staff'));
update memberships m set source = 'transfer'
where m.source is null
  and exists (select 1 from stamps s where s.membership_id = m.id and s.reason = 'transfer');

-- paper card transfers now label the card they create
create or replace function complete_transfer(p_code text, p_shop_id uuid, p_confirmed int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_req transfer_requests%rowtype;
  v_membership memberships%rowtype;
  v_max int;
begin
  if not exists (select 1 from shop_members
                 where shop_id = p_shop_id and user_id = auth.uid()) then
    raise exception 'You are not staff at this shop.';
  end if;

  select * into v_req from transfer_requests
   where code = p_code and shop_id = p_shop_id
     and status = 'pending' and expires_at > now()
   order by created_at desc limit 1;
  if not found then raise exception 'No transfer with that code. It may have expired.'; end if;

  if v_req.user_id = auth.uid()
     and not (select is_test from shops where id = p_shop_id) then
    raise exception 'You can''t verify your own card.';
  end if;

  select greatest(stamps_needed, v_req.claimed_stamps) into v_max
    from stamp_programs where shop_id = p_shop_id;
  if p_confirmed < 0 or p_confirmed > v_max then
    raise exception 'Confirm between 0 and % stamps.', v_max;
  end if;

  -- new: brand new cards remember they came from paper
  insert into memberships (user_id, shop_id, source) values (v_req.user_id, p_shop_id, 'transfer')
  on conflict (user_id, shop_id) do update set hidden_at = null
  returning * into v_membership;

  update memberships m
     set card_image_path      = pc.image_path,
         card_back_image_path = pc.image_back_path,
         card_image_aspect    = pc.image_aspect
    from personal_cards pc
   where pc.id = v_req.personal_card_id and m.id = v_membership.id;

  if p_confirmed > 0 then
    insert into stamps (membership_id, given_by, reason)
    select v_membership.id, auth.uid(), 'transfer' from generate_series(1, p_confirmed);
  end if;

  update transfer_requests set status = 'completed' where id = v_req.id;
  update personal_cards set transferred_at = now() where id = v_req.personal_card_id;

  return balance(v_membership);
end;
$$;

-- 6. everything the insights page needs, in one trip
create or replace function shop_insights(p_shop_id uuid, p_tz text default 'America/Los_Angeles')
returns jsonb
language sql stable
security invoker
set search_path = public
as $$
  with v as (
    select s.membership_id, min(s.created_at) as at
    from stamps s join memberships m on m.id = s.membership_id
    where m.shop_id = p_shop_id and s.reason = 'purchase'
    group by s.membership_id, coalesce(s.visit_id, s.id)
  ),
  lv as (select membership_id, at, at at time zone p_tz as t from v),
  needed as (select coalesce((select stamps_needed from stamp_programs where shop_id = p_shop_id), 10) as n),
  mem as (
    select m.id, m.created_at, m.source, balance(m) as bal
    from memberships m where m.shop_id = p_shop_id and m.hidden_at is null
  ),
  red as (
    select r.membership_id, r.created_at
    from redemptions r join memberships m on m.id = r.membership_id
    where m.shop_id = p_shop_id
  ),
  first_red as (select membership_id, min(created_at) as at from red group by membership_id),
  gaps as (
    select extract(epoch from (at - lag(at) over (partition by membership_id order by at))) / 86400 as g from v
  ),
  local_days as (
    select d::date as d from generate_series((now() at time zone p_tz)::date - 28, (now() at time zone p_tz)::date - 1, interval '1 day') d
  ),
  day_counts as (
    select ld.d, extract(isodow from ld.d)::int as dow,
           (select count(*) from lv where lv.t::date = ld.d)::int as n
    from local_days ld
  ),
  coh as (
    select date_trunc('week', m.created_at at time zone p_tz)::date as wk, m.id, m.created_at
    from mem m where m.created_at > now() - interval '49 days'
  ),
  coh_act as (
    select c.wk, floor(extract(epoch from (v.at - c.created_at)) / 604800)::int as k, count(distinct c.id)::int as n
    from coh c join v on v.membership_id = c.id and v.at >= c.created_at
    group by 1, 2
  )
  select jsonb_build_object(
    -- visits by weekday (1 = mon) and hour, last 30 days
    'heat', (select coalesce(jsonb_agg(jsonb_build_object('dow', dow, 'hour', hour, 'n', n)), '[]') from (
      select extract(isodow from t)::int as dow, extract(hour from t)::int as hour, count(*)::int as n
      from lv where at > now() - interval '30 days' group by 1, 2) x),
    -- typical visits per weekday from the last 4 weeks, used for the 7 day forecast
    'week', (select coalesce(jsonb_agg(o), '[]') from (
      select jsonb_build_object('dow', dow, 'avg', round(avg(n), 1), 'low', min(n), 'high', max(n)) as o
      from day_counts group by dow) x),
    -- days between one visit and the next (capped at 30)
    'gaps', (select coalesce(jsonb_agg(jsonb_build_object('days', d, 'n', n)), '[]') from (
      select least(floor(g), 30)::int as d, count(*)::int as n from gaps where g is not null group by 1) x),
    'rewards', jsonb_build_object(
      'needed', (select n from needed),
      'stampsOut', (select coalesce(sum(greatest(bal, 0)), 0) from mem),
      'fullWaiting', (select count(*) from mem where bal >= (select n from needed)),
      'redeemed', (select count(*) from red),
      'avgDaysToFirst', (select round(avg(extract(epoch from (f.at - m.created_at)) / 86400)) from first_red f join mem m on m.id = f.membership_id),
      'redeemedOld', (select count(*) from red where created_at < now() - interval '14 days'),
      'cameBackAfter', (select count(*) from red r where r.created_at < now() - interval '14 days'
                          and exists (select 1 from v where v.membership_id = r.membership_id and v.at > r.created_at))
    ),
    -- how many cards sit at each stamp count (not full yet)
    'stall', (select coalesce(jsonb_agg(jsonb_build_object('stamps', b, 'n', n) order by b), '[]') from (
      select bal as b, count(*)::int as n from mem where bal < (select n from needed) group by bal) x),
    'loop', jsonb_build_object(
      'joined', (select count(*) from mem),
      'secondVisit', (select count(*) from (select membership_id from v group by 1 having count(*) >= 2) x),
      'rewarded', (select count(*) from first_red),
      'backAfterReward', (select count(*) from first_red f where exists (select 1 from v where v.membership_id = f.membership_id and v.at > f.at))
    ),
    -- signup weeks, and how many from each came in during week 0..6 after joining
    'cohorts', (select coalesce(jsonb_agg(jsonb_build_object('week', wk, 'size', size, 'active', act) order by wk), '[]') from (
      select c.wk, count(*)::int as size,
             (select coalesce(jsonb_object_agg(a.k, a.n), '{}') from coh_act a where a.wk = c.wk and a.k between 0 and 6) as act
      from coh c group by c.wk) x),
    'sources', (select coalesce(jsonb_agg(jsonb_build_object('source', s, 'n', n)), '[]') from (
      select coalesce(source, 'unknown') as s, count(*)::int as n from mem group by 1) x)
  );
$$;

-- 7. one day, event by event, for the replay
create or replace function day_events(p_shop_id uuid, p_day date, p_tz text default 'America/Los_Angeles')
returns table (at timestamptz, kind text)
language sql stable
security invoker
set search_path = public
as $$
  select * from (
    select min(s.created_at), 'stamp'
    from stamps s join memberships m on m.id = s.membership_id
    where m.shop_id = p_shop_id and s.reason = 'purchase' and (s.created_at at time zone p_tz)::date = p_day
    group by coalesce(s.visit_id, s.id)
    union all
    select r.created_at, 'reward'
    from redemptions r join memberships m on m.id = r.membership_id
    where m.shop_id = p_shop_id and (r.created_at at time zone p_tz)::date = p_day
    union all
    select m.created_at, 'join'
    from memberships m
    where m.shop_id = p_shop_id and (m.created_at at time zone p_tz)::date = p_day
  ) e
  order by 1;
$$;
