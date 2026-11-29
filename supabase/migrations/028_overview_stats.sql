-- overview numbers for this period and the one before it, so the dashboard can show change
create or replace function overview_stats(p_shop_id uuid, p_days int default 30)
returns table (period text, visits int, new_members int, rewards int, active_count int, repeat_count int)
language sql stable
security invoker -- staff read rules still apply
set search_path = public
as $$
  with periods as (
    select 'current' as period, now() - make_interval(days => p_days) as since, now() as until
    union all
    select 'previous', now() - make_interval(days => p_days * 2), now() - make_interval(days => p_days)
  ),
  -- every purchase stamp in either period, tagged with its visit
  visit_rows as (
    select p.period, s.membership_id, coalesce(s.visit_id, s.id) as visit
    from periods p
    join stamps s on s.created_at > p.since and s.created_at <= p.until and s.reason = 'purchase'
    join memberships m on m.id = s.membership_id and m.shop_id = p_shop_id
  ),
  per_member as (
    select period, membership_id, count(distinct visit) as n
    from visit_rows group by period, membership_id
  )
  select
    p.period,
    (select count(distinct visit)::int from visit_rows v where v.period = p.period),
    (select count(*)::int from memberships m
      where m.shop_id = p_shop_id and m.created_at > p.since and m.created_at <= p.until),
    (select count(*)::int from redemptions r join memberships m on m.id = r.membership_id
      where m.shop_id = p_shop_id and r.created_at > p.since and r.created_at <= p.until),
    (select count(*)::int from per_member pm where pm.period = p.period),
    (select count(*)::int from per_member pm where pm.period = p.period and pm.n >= 2)
  from periods p;
$$;
