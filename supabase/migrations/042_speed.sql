-- 042: indexes. the stamps table never had one on membership_id, so every balance and
-- every "is this my shop" check read the whole table. fine with 50 stamps, not with demo shops
create index if not exists stamps_card_time on stamps (membership_id, created_at);
create index if not exists stamps_visit on stamps (visit_id);
create index if not exists redemptions_card_time on redemptions (membership_id, created_at);
create index if not exists memberships_shop on memberships (shop_id);
create index if not exists shop_members_user on shop_members (user_id);
create index if not exists stamp_promos_shop on stamp_promos (shop_id, starts_at);
create index if not exists offers_shop on offers (shop_id);
analyze stamps, redemptions, memberships, shop_members;

-- today vs typical counted every hour of 5 days by rescanning all visits (120 scans).
-- now it groups once and joins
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
  tally as (
    select t::date as d, extract(hour from t)::int as h, count(*)::int as n from visits group by 1, 2
  ),
  counts as (
    select days.k, h.h, coalesce(tally.n, 0) as n
    from days cross join generate_series(0, 23) as h(h)
    left join tally on tally.d = days.d and tally.h = h.h
  )
  select h, max(n) filter (where k = 0), round(avg(n) filter (where k > 0), 2),
         min(n) filter (where k > 0), max(n) filter (where k > 0)
  from counts group by h order by h;
$$;
