-- data for the customers, rewards, deals and settings pages

-- 1. shops: where they are, when they're open, and their clock
alter table shops add column if not exists address text check (length(address) <= 200);
alter table shops add column if not exists hours text check (length(hours) <= 120);
alter table shops add column if not exists timezone text not null default 'America/Los_Angeles'
  check (timezone in ('America/Los_Angeles', 'America/Denver', 'America/Phoenix', 'America/Chicago',
                      'America/New_York', 'America/Anchorage', 'Pacific/Honolulu'));
-- owners and managers can edit these too (is_test stays locked)
grant update (name, category, color_hex, address, hours, timezone) on shops to authenticated;

-- 2. stamp card: what the reward costs, what people spend, and the wait between stamps
alter table stamp_programs add column if not exists reward_cost numeric(6, 2) check (reward_cost >= 0 and reward_cost <= 500);
alter table stamp_programs add column if not exists spend_per_visit numeric(7, 2) check (spend_per_visit > 0 and spend_per_visit <= 1000);
alter table stamp_programs add column if not exists cooldown_minutes int not null default 2 check (cooldown_minutes between 0 and 30);

-- 3. deals can repeat on certain days, during certain hours, for certain people
alter table stamp_promos add column if not exists days_of_week int[] check (days_of_week <@ array[1, 2, 3, 4, 5, 6, 7]);
alter table stamp_promos add column if not exists start_time time;
alter table stamp_promos add column if not exists end_time time;
alter table stamp_promos add column if not exists audience text not null default 'everyone'
  check (audience in ('everyone', 'new', 'drifting'));
alter table stamp_promos drop constraint if exists promo_hours_pair;
alter table stamp_promos add constraint promo_hours_pair
  check ((start_time is null and end_time is null) or (start_time is not null and end_time is not null and start_time < end_time));

-- the best deal that applies to this card right now (1 = no deal)
create or replace function promo_multiplier(p_card memberships)
returns int
language sql stable
set search_path = public
as $$
  select coalesce(max(p.multiplier), 1)
  from stamp_promos p
  join shops s on s.id = p.shop_id
  where p.shop_id = p_card.shop_id
    and now() between p.starts_at and p.ends_at
    -- only on the picked weekdays (1 = monday), in the shop's own time zone
    and (p.days_of_week is null or extract(isodow from now() at time zone s.timezone)::int = any(p.days_of_week))
    and (p.start_time is null or (now() at time zone s.timezone)::time between p.start_time and p.end_time)
    and (
      p.audience = 'everyone'
      or (p.audience = 'new' and p_card.created_at > now() - interval '14 days')
      -- drifting = no purchase in 3 weeks, so their come back visit gets the bonus
      or (p.audience = 'drifting' and not exists (
            select 1 from stamps st
            where st.membership_id = p_card.id and st.reason = 'purchase'
              and st.created_at > now() - interval '21 days'))
    );
$$;

-- give_stamps now uses the shop's own cooldown and the smarter deal matching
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

-- 4. staff notes and tags on a customer. customers never see these
create table if not exists member_profiles (
  membership_id uuid primary key references memberships on delete cascade,
  tags text[] not null default '{}' check (coalesce(array_length(tags, 1), 0) <= 10),
  note text check (length(note) <= 500),
  updated_by uuid references auth.users on delete set null default auth.uid(),
  updated_at timestamptz not null default now()
);
alter table member_profiles enable row level security;

-- reusable check: am i staff at the shop this card belongs to?
create or replace function is_card_staff(p_membership_id uuid)
returns boolean
language sql stable
security invoker
set search_path = public
as $$
  select exists (
    select 1 from memberships m join shop_members sm on sm.shop_id = m.shop_id
    where m.id = p_membership_id and sm.user_id = auth.uid()
  );
$$;

drop policy if exists "staff see member notes" on member_profiles;
create policy "staff see member notes" on member_profiles for select using (is_card_staff(membership_id));
drop policy if exists "staff add member notes" on member_profiles;
create policy "staff add member notes" on member_profiles for insert with check (is_card_staff(membership_id));
drop policy if exists "staff edit member notes" on member_profiles;
create policy "staff edit member notes" on member_profiles for update using (is_card_staff(membership_id)) with check (is_card_staff(membership_id));

-- 5. joining remembers how they got here (sticker, qr, app). old callers still work
drop function if exists join_shop(uuid);
create function join_shop(p_shop_id uuid, p_source text default null)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into memberships (user_id, shop_id, source)
  values (auth.uid(), p_shop_id, case when p_source in ('nfc', 'qr', 'app') then p_source end)
  on conflict (user_id, shop_id) do update set hidden_at = null;
end;
$$;
revoke all on function join_shop(uuid, text) from public, anon;
grant execute on function join_shop(uuid, text) to authenticated;

-- 6. customers table gets usual gap, how they joined, tags and notes
drop function if exists shop_customers(uuid);
create function shop_customers(p_shop_id uuid)
returns table (
  membership_id uuid, member_number text, joined_at timestamptz, source text, from_paper boolean,
  visits int, last_visit timestamptz, avg_gap_days numeric, balance int, rewards int, tags text[], note text
)
language sql stable
security invoker
set search_path = public
as $$
  select
    m.id, m.member_number, m.created_at, m.source,
    exists (select 1 from transfer_requests t
            where t.shop_id = m.shop_id and t.user_id = m.user_id and t.status = 'completed'),
    coalesce(v.visits, 0), v.last_at,
    case when v.visits >= 2 then round((extract(epoch from (v.last_at - v.first_at)) / 86400 / (v.visits - 1))::numeric, 1) end,
    balance(m),
    (select count(*)::int from redemptions r where r.membership_id = m.id),
    coalesce(mp.tags, '{}'), mp.note
  from memberships m
  left join lateral (
    -- one row per visit, then count them
    select count(*)::int as visits, min(at) as first_at, max(at) as last_at
    from (select min(s.created_at) as at from stamps s
          where s.membership_id = m.id and s.reason = 'purchase'
          group by coalesce(s.visit_id, s.id)) x
  ) v on true
  left join member_profiles mp on mp.membership_id = m.id
  where m.shop_id = p_shop_id and m.hidden_at is null
  order by v.last_at desc nulls last;
$$;

-- 7. one customer's profile: weekly visits, habits, history
create or replace function member_detail(p_membership_id uuid, p_tz text default 'America/Los_Angeles')
returns jsonb
language sql stable
security invoker
set search_path = public
as $$
  with v as (
    select min(s.created_at) as at, count(*) filter (where s.reason = 'purchase') as n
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

-- 8. team list also says how many stamps each person gave this month
drop function if exists shop_team(uuid);
create function shop_team(p_shop_id uuid)
returns table (user_id uuid, email text, name text, role shop_role, is_you boolean, stamps_30d int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_shop_manager(p_shop_id) then
    raise exception 'Only owners and managers can see the team.';
  end if;
  return query
    select sm.user_id, u.email::text, p.display_name, sm.role, sm.user_id = auth.uid(),
           (select count(*)::int from stamps s join memberships m on m.id = s.membership_id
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
