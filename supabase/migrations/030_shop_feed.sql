-- what's been happening at the counter, newest first
create or replace function shop_feed(p_shop_id uuid, p_limit int default 12)
returns table (id text, kind text, member_number text, amount int, bonus int, happened_at timestamptz)
language sql stable
security invoker -- staff read rules still apply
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
      and s.created_at > now() - interval '7 days'
    group by coalesce(s.visit_id::text, s.id::text), m.member_number

    union all
    -- rewards redeemed
    select 'r-' || r.id, 'reward', m.member_number, r.stamps_used, 0, r.created_at
    from redemptions r join memberships m on m.id = r.membership_id
    where m.shop_id = p_shop_id and r.created_at > now() - interval '7 days'

    union all
    -- paper cards moved over (all stamps from one transfer land at the same moment)
    select 't-' || m.id || '-' || s.created_at, 'transfer', m.member_number, count(*)::int, 0, s.created_at
    from stamps s join memberships m on m.id = s.membership_id
    where m.shop_id = p_shop_id and s.reason = 'transfer'
      and s.created_at > now() - interval '7 days'
    group by m.id, m.member_number, s.created_at

    union all
    -- new members
    select 'j-' || m.id, 'join', m.member_number, 0, 0, m.created_at
    from memberships m
    where m.shop_id = p_shop_id and m.created_at > now() - interval '7 days'
  ) feed
  order by happened_at desc
  limit p_limit;
$$;
