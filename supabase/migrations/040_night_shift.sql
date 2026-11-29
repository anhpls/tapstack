-- 040: night shift v1. every night after close it reads the shop, writes shift notes, and drafts
-- (or runs, within a weekly budget) boosts, offers for drifting regulars, birthday week and reward
-- tuning. offers it sends hold back 1 in 10 people at random so the results can be checked honestly

create table if not exists night_shift_settings (
  shop_id uuid primary key references shops on delete cascade,
  enabled boolean not null default false,
  mode text not null default 'suggest' check (mode in ('suggest', 'auto')),
  weekly_budget numeric(7, 2) not null default 40 check (weekly_budget between 0 and 5000),
  allow_boosts boolean not null default true,
  allow_offers boolean not null default true,
  allow_birthday boolean not null default true,
  allow_tuning boolean not null default true,
  updated_at timestamptz not null default now()
);
alter table night_shift_settings enable row level security;
drop policy if exists "staff see night shift" on night_shift_settings;
create policy "staff see night shift" on night_shift_settings for select
  using (exists (select 1 from shop_members where shop_id = night_shift_settings.shop_id and user_id = auth.uid()));
drop policy if exists "managers start night shift" on night_shift_settings;
create policy "managers start night shift" on night_shift_settings for insert with check (is_shop_manager(shop_id));
drop policy if exists "managers change night shift" on night_shift_settings;
create policy "managers change night shift" on night_shift_settings for update using (is_shop_manager(shop_id)) with check (is_shop_manager(shop_id));

create table if not exists night_shift_runs (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  ran_at timestamptz not null default now(),
  notes jsonb not null default '[]', -- [{kind, title, body}]
  stats jsonb not null default '{}'
);
create index if not exists night_shift_runs_shop on night_shift_runs (shop_id, ran_at desc);
alter table night_shift_runs enable row level security;
drop policy if exists "staff see shift notes" on night_shift_runs;
create policy "staff see shift notes" on night_shift_runs for select
  using (exists (select 1 from shop_members where shop_id = night_shift_runs.shop_id and user_id = auth.uid()));

create table if not exists night_shift_ideas (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  run_id uuid references night_shift_runs on delete set null,
  kind text not null check (kind in ('boost', 'offer', 'birthday', 'tuning')),
  title text not null,
  why text not null,
  cost numeric(8, 2) not null default 0,      -- what it should cost the shop, in dollars
  predicted numeric(7, 1) not null default 0, -- extra visits it should bring
  payload jsonb not null default '{}',
  status text not null default 'pending' check (status in ('pending', 'applied', 'skipped', 'expired')),
  created_at timestamptz not null default now(),
  decided_at timestamptz,
  promo_id uuid references stamp_promos on delete set null,
  offer_id uuid references offers on delete set null
);
create index if not exists night_shift_ideas_shop on night_shift_ideas (shop_id, created_at desc);
alter table night_shift_ideas enable row level security;
drop policy if exists "staff see ideas" on night_shift_ideas;
create policy "staff see ideas" on night_shift_ideas for select
  using (exists (select 1 from shop_members where shop_id = night_shift_ideas.shop_id and user_id = auth.uid()));

-- who an offer was aimed at, and who was held back at random to compare against
create table if not exists night_shift_targets (
  offer_id uuid not null references offers on delete cascade,
  membership_id uuid not null references memberships on delete cascade,
  held_back boolean not null,
  created_at timestamptz not null default now(),
  primary key (offer_id, membership_id)
);
alter table night_shift_targets enable row level security;
drop policy if exists "staff see targets" on night_shift_targets;
create policy "staff see targets" on night_shift_targets for select using (is_card_staff(membership_id));

-- what night shift made, so results can be credited to it
alter table stamp_promos add column if not exists night_shift boolean not null default false;
alter table offers add column if not exists night_shift boolean not null default false;

-- held back people can't use the offer they were held back from
create or replace function offer_ok(p_offer offers, p_card memberships)
returns boolean
language sql stable
security definer
set search_path = public
as $$
  select p_offer.shop_id = p_card.shop_id
    and now() between p_offer.starts_at and p_offer.ends_at
    and (p_offer.days_of_week is null or extract(isodow from now() at time zone s.timezone)::int = any(p_offer.days_of_week))
    and (p_offer.start_time is null or (now() at time zone s.timezone)::time between p_offer.start_time and p_offer.end_time)
    and (
      p_offer.audience = 'everyone'
      or (p_offer.audience = 'new' and p_card.created_at > now() - interval '14 days')
      or (p_offer.audience = 'drifting' and not exists (
            select 1 from stamps st where st.membership_id = p_card.id and st.reason = 'purchase'
              and st.created_at > now() - interval '21 days'))
      or (p_offer.audience = 'birthday' and in_birthday_week(p_card.user_id, s.timezone))
    )
    and not exists (select 1 from night_shift_targets t
                     where t.offer_id = p_offer.id and t.membership_id = p_card.id and t.held_back)
    and case p_offer.limit_kind
      when 'once' then not exists (select 1 from offer_uses u where u.offer_id = p_offer.id and u.membership_id = p_card.id)
      when 'weekly' then (select count(*) from offer_uses u where u.offer_id = p_offer.id and u.membership_id = p_card.id
                            and u.created_at > now() - interval '7 days') < p_offer.limit_n
      when 'first' then (select count(*) from offer_uses u where u.offer_id = p_offer.id) < p_offer.limit_n
      else true
    end
  from shops s where s.id = p_offer.shop_id;
$$;
revoke all on function offer_ok(offers, memberships) from public, anon, authenticated;

-- offers got a new column, so the app's offer list can't build an offers row by hand anymore.
-- copy the row and blank out the time-of-day rules instead (the app shows those itself)
create or replace function my_offers(p_membership_id uuid)
returns table (id uuid, name text, kind text, item text, free_item text, value numeric, min_spend numeric,
               ends_at timestamptz, days_of_week int[], start_time time, end_time time,
               limit_kind text, limit_n int, require_code boolean)
language plpgsql stable
security definer
set search_path = public
as $$
declare
  v_card memberships%rowtype;
begin
  select m.* into v_card from memberships m where m.id = p_membership_id and m.user_id = auth.uid();
  if not found then raise exception 'Card not found.'; end if;
  return query
    select o.id, o.name, o.kind, o.item, o.free_item, o.value, o.min_spend, o.ends_at, o.days_of_week,
           o.start_time, o.end_time, o.limit_kind, o.limit_n, o.require_code
    from offers o
    where o.shop_id = v_card.shop_id and now() < o.ends_at
      and offer_ok(jsonb_populate_record(o, '{"days_of_week": null, "start_time": null, "end_time": null}'::jsonb), v_card)
    order by o.ends_at;
end;
$$;

-- turn one idea into the real thing. no permission checks here, the callers do that
create or replace function night_shift_apply_idea(p_idea_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  i night_shift_ideas%rowtype;
  v_tz text;
  v_promo uuid;
  v_offer uuid;
  v_day date;
begin
  select * into i from night_shift_ideas where id = p_idea_id and status = 'pending' for update;
  if not found then return; end if;
  select timezone into v_tz from shops where id = i.shop_id;

  if i.kind = 'boost' then
    v_day := (i.payload ->> 'date')::date;
    insert into stamp_promos (shop_id, name, multiplier, starts_at, ends_at, start_time, end_time, audience, night_shift)
    values (i.shop_id, i.payload ->> 'name', (i.payload ->> 'multiplier')::int,
            v_day::timestamp at time zone v_tz, (v_day + 1)::timestamp at time zone v_tz - interval '1 second',
            (i.payload ->> 'start_time')::time, (i.payload ->> 'end_time')::time, 'everyone', true)
    returning id into v_promo;
  elsif i.kind = 'birthday' then
    insert into stamp_promos (shop_id, name, multiplier, starts_at, ends_at, audience, night_shift)
    values (i.shop_id, 'Birthday Week', 2, now(), now() + interval '365 days', 'birthday', true)
    returning id into v_promo;
  elsif i.kind = 'offer' then
    insert into offers (shop_id, name, kind, value, starts_at, ends_at, audience, limit_kind, require_code, night_shift)
    values (i.shop_id, i.payload ->> 'name', 'percent', (i.payload ->> 'value')::numeric, now(), now() + interval '7 days',
            'drifting', 'once', false, true)
    returning id into v_offer;
    -- everyone drifting right now, 1 in 10 held back at random to measure against
    -- shuffle, then hold back the first 1 in 10 (at least 1 once there are 5 people)
    insert into night_shift_targets (offer_id, membership_id, held_back)
    select v_offer, x.id, x.k <= case when x.total >= 5 then greatest(1, floor(x.total * 0.1)) else 0 end
    from (
      select m.id, row_number() over (order by random()) as k, count(*) over () as total
      from drift_candidates(i.shop_id, 200) d
      join memberships m on m.shop_id = i.shop_id and m.member_number = d.member_number
    ) x;
  elsif i.kind = 'tuning' then
    update stamp_programs set stamps_needed = (i.payload ->> 'stamps_needed')::int where shop_id = i.shop_id;
  end if;

  update night_shift_ideas set status = 'applied', decided_at = now(), promo_id = v_promo, offer_id = v_offer where id = i.id;
end;
$$;
revoke all on function night_shift_apply_idea(uuid) from public, anon, authenticated;

-- the nightly work for one shop. returns the run id
create or replace function night_shift_plan(p_shop_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_tz text;
  v_set night_shift_settings%rowtype;
  v_prog stamp_programs%rowtype;
  v_today date;
  v_yday date;
  v_y int;
  v_typ numeric;
  v_points boolean;
  v_per_visit numeric;   -- stamps or points one visit earns
  v_unit_cost numeric;   -- dollars one bonus stamp or point costs the shop
  v_bill numeric;
  v_lift numeric;
  v_run uuid;
  v_notes jsonb := '[]';
  v_spent numeric;
  v_drift int;
  v_bdays int;
  b record;
  r record;
  v_day date;
  v_normal numeric;
  v_extra numeric;
  v_cost numeric;
  v_idea uuid;
  v_gap numeric;
  v_days numeric;
  v_first_cost numeric;
  v_first_pts int;
  v_ns_extra numeric;
  v_ns_cost numeric;
  v_dow_names text[] := array['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
begin
  -- from the app: owners and managers only. from the nightly schedule: no user, allowed
  if auth.uid() is not null and not is_shop_manager(p_shop_id) then
    raise exception 'Only owners and managers can run Night Shift.';
  end if;

  select timezone into v_tz from shops where id = p_shop_id;
  if v_tz is null then raise exception 'No such shop.'; end if;
  select * into v_set from night_shift_settings where shop_id = p_shop_id;
  if not found then
    insert into night_shift_settings (shop_id) values (p_shop_id) returning * into v_set;
  end if;
  select * into v_prog from stamp_programs where shop_id = p_shop_id;
  v_points := v_prog.earn_type = 'spend';
  v_today := (now() at time zone v_tz)::date;
  v_yday := v_today - 1;

  -- what things cost: a bonus stamp costs (reward cost / stamps needed); a bonus point, (first rung cost / its points)
  select avg(bill) into v_bill from stamps s join memberships m on m.id = s.membership_id
   where m.shop_id = p_shop_id and s.bill is not null and s.created_at > now() - interval '90 days';
  v_bill := coalesce(v_prog.spend_per_visit, v_bill, case when v_points then 40 else 8 end);
  if v_points then
    select cost, points into v_first_cost, v_first_pts from reward_levels where shop_id = p_shop_id order by points limit 1;
    v_per_visit := floor(v_bill * v_prog.points_per_dollar);
    v_unit_cost := coalesce(v_first_cost, 5) / greatest(coalesce(v_first_pts, 100), 1);
  else
    v_per_visit := 1.2;
    v_unit_cost := coalesce(v_prog.reward_cost, 1.5) / greatest(v_prog.stamps_needed, 1);
  end if;

  -- what 2x deals usually do here, else a careful guess
  select avg((visits - expected) / expected) into v_lift from deal_results(p_shop_id)
   where multiplier = 2 and expected >= 1 and ends_at < now();
  v_lift := least(0.6, greatest(0, coalesce(v_lift, 0.12)));

  -- old suggestions nobody answered don't hang around
  update night_shift_ideas set status = 'expired'
   where shop_id = p_shop_id and status = 'pending' and created_at < now() - interval '2 days';

  insert into night_shift_runs (shop_id) values (p_shop_id) returning id into v_run;

  ---- notes: how yesterday went
  with v as (
    select min(s.created_at) as at from stamps s join memberships m on m.id = s.membership_id
    where m.shop_id = p_shop_id and s.reason = 'purchase' and s.created_at > now() - interval '35 days'
    group by coalesce(s.visit_id, s.id)
  )
  select count(*) filter (where (at at time zone v_tz)::date = v_yday),
         (count(*) filter (where (at at time zone v_tz)::date in (v_yday - 7, v_yday - 14, v_yday - 21, v_yday - 28)))::numeric / 4
    into v_y, v_typ from v;
  if v_typ >= 1 then
    v_notes := v_notes || jsonb_build_object('kind', 'day',
      'title', format('Yesterday ran %s%% %s a typical %s.', abs(round((v_y - v_typ) / v_typ * 100)),
                      case when v_y >= v_typ then 'ahead of' else 'behind' end, v_dow_names[extract(isodow from v_yday)::int]),
      'body', format('%s visits, about %s on a normal one.', v_y, round(v_typ)));
  elsif v_y > 0 then
    v_notes := v_notes || jsonb_build_object('kind', 'day', 'title', format('Yesterday: %s visit%s.', v_y, case when v_y = 1 then '' else 's' end),
      'body', 'Not enough history yet to compare against a normal day.');
  else
    v_notes := v_notes || jsonb_build_object('kind', 'day', 'title', 'No visits yesterday.', 'body', 'Quiet day, or the shop was closed.');
  end if;

  ---- notes: the last deal that finished
  for r in select * from deal_results(p_shop_id) where ends_at < now() and ends_at > now() - interval '7 days' and expected >= 1
           order by ends_at desc limit 1 loop
    v_notes := v_notes || jsonb_build_object('kind', case when r.visits >= r.expected then 'win' else 'miss' end,
      'title', case when r.visits >= r.expected then format('%s earned its keep.', r.name) else format('%s didn’t move visits.', r.name) end,
      'body', format('%s visits vs about %s normally, for %s bonus %s.', r.visits, round(r.expected),
                     r.bonus_stamps, case when v_points then 'points' else 'stamps' end));
  end loop;

  ---- notes: drifting regulars and birthdays
  select count(*) into v_drift from drift_candidates(p_shop_id, 200);
  if v_drift > 0 then
    v_notes := v_notes || jsonb_build_object('kind', 'people',
      'title', format('%s regular%s drifting.', v_drift, case when v_drift = 1 then ' is' else 's are' end),
      'body', 'Each is past twice their usual time between visits.');
  end if;
  select count(*) into v_bdays from memberships m
   where m.shop_id = p_shop_id and m.hidden_at is null
     and not in_birthday_week(m.user_id, v_tz) and in_birthday_week(m.user_id, v_tz, 7);

  ---- what's been spent this week, so we never go over
  select coalesce(sum(cost), 0) into v_spent from night_shift_ideas
   where shop_id = p_shop_id and status = 'applied' and decided_at > now() - interval '7 days';

  ---- idea: a 2x boost in the quietest 3 hours of the coming week
  if v_set.allow_boosts then
    select dow, h, n into b from (
      with v as (
        select min(s.created_at) as at from stamps s join memberships m on m.id = s.membership_id
        where m.shop_id = p_shop_id and s.reason = 'purchase' and s.created_at > now() - interval '28 days'
        group by coalesce(s.visit_id, s.id)
      ),
      heat as (
        select extract(isodow from at at time zone v_tz)::int as dow, extract(hour from at at time zone v_tz)::int as hr, count(*) as n
        from v group by 1, 2
      ),
      open_hours as (select min(hr) as lo, max(hr) as hi from heat)
      select d.dow, h.h, coalesce((select sum(n) from heat where heat.dow = d.dow and heat.hr between h.h and h.h + 2), 0) as n
      from generate_series(1, 7) d(dow), open_hours o, generate_series(o.lo, greatest(o.lo, o.hi - 2)) h(h)
    ) blocks
    -- quiet but open: at least 30% of a typical 3 hours, so it never picks the hour you're closing
    where n >= greatest(2, 0.3 * (
            select percentile_cont(0.5) within group (order by n2) from (
              select dd, hh, (select count(*) from stamps s join memberships m on m.id = s.membership_id
                               where m.shop_id = p_shop_id and s.reason = 'purchase' and s.created_at > now() - interval '28 days'
                                 and extract(isodow from s.created_at at time zone v_tz) = dd
                                 and extract(hour from s.created_at at time zone v_tz) between hh and hh + 2) as n2
              from generate_series(1, 7) dd, generate_series(6, 20) hh) q where n2 > 0))
      and (select count(*) from stamps s join memberships m on m.id = s.membership_id
                      where m.shop_id = p_shop_id and s.reason = 'purchase' and s.created_at > now() - interval '28 days') >= 20
    order by n, dow, h limit 1;
    if found then
      v_day := v_today + ((b.dow - extract(isodow from v_today)::int + 7) % 7);
      if v_day = v_today then v_day := v_day + 7; end if;
      if not exists (select 1 from stamp_promos p where p.shop_id = p_shop_id
                       and p.starts_at < ((v_day + 1)::timestamp at time zone v_tz) and p.ends_at > (v_day::timestamp at time zone v_tz)) then
        v_normal := b.n / 4.0;
        v_extra := v_normal * v_lift;
        v_cost := round((v_normal + v_extra) * v_per_visit * v_unit_cost, 2);
        insert into night_shift_ideas (shop_id, run_id, kind, title, why, cost, predicted, payload)
        values (p_shop_id, v_run, 'boost',
          format('Run a 2x boost %s %s–%s', v_dow_names[b.dow], to_char(make_time(b.h, 0, 0), 'FMHH12 AM'), to_char(make_time((b.h + 3) % 24, 0, 0), 'FMHH12 AM')),
          format('Your quietest stretch the last 4 weeks: about %s visit%s a week. 2x deals here usually add %s%%.', round(v_normal, 1),
                 case when round(v_normal, 1) = 1 then '' else 's' end, round(v_lift * 100)),
          v_cost, round(v_extra, 1),
          jsonb_build_object('name', 'Quiet Hours Boost', 'multiplier', 2, 'date', v_day,
                             'start_time', make_time(b.h, 0, 0), 'end_time', make_time(least(b.h + 3, 23), case when b.h + 3 > 23 then 59 else 0 end, 0)));
      end if;
    end if;
  end if;

  ---- idea: birthday week, when birthdays are coming and it isn't on
  if v_set.allow_birthday and v_bdays > 0
     and not exists (select 1 from stamp_promos p where p.shop_id = p_shop_id and p.audience = 'birthday' and p.ends_at > now()) then
    v_cost := round(v_bdays * 0.6 * v_per_visit * v_unit_cost, 2);
    insert into night_shift_ideas (shop_id, run_id, kind, title, why, cost, predicted, payload)
    values (p_shop_id, v_run, 'birthday', 'Turn on Birthday Week',
      format('%s birthday week%s start in the next 7 days. Members get 2x during their own week.', v_bdays, case when v_bdays = 1 then '' else 's' end),
      v_cost, round(v_bdays * 0.6, 1), '{}'::jsonb);
  end if;

  ---- idea: a come back offer for drifting regulars, with a held back group
  if v_set.allow_offers and v_drift >= 3
     and not exists (select 1 from offers o where o.shop_id = p_shop_id and o.night_shift and o.audience = 'drifting' and o.ends_at > now()) then
    v_cost := round(v_drift * 0.4 * v_bill * 0.15, 2);
    insert into night_shift_ideas (shop_id, run_id, kind, title, why, cost, predicted, payload)
    values (p_shop_id, v_run, 'offer', format('Send 15%% off to %s drifting regulars', v_drift),
      'They’re past twice their usual gap. 1 in 10 is held back at random so you can see if it really worked.',
      v_cost, round(v_drift * 0.4, 1), jsonb_build_object('name', 'Come back: 15% off', 'value', 15));
  end if;

  ---- idea: a reward that's too far away for casual customers (stamp shops)
  if v_set.allow_tuning and not v_points and v_prog.stamps_needed > 6
     and not exists (select 1 from night_shift_ideas where shop_id = p_shop_id and kind = 'tuning' and created_at > now() - interval '30 days') then
    with v as (
      select s.membership_id, min(s.created_at) as at from stamps s join memberships m on m.id = s.membership_id
      where m.shop_id = p_shop_id and s.reason = 'purchase' group by s.membership_id, coalesce(s.visit_id, s.id)
    ),
    g as (
      select membership_id, extract(epoch from max(at) - min(at)) / 86400 / (count(*) - 1) as gap
      from v group by membership_id having count(*) >= 2
    )
    select percentile_cont(0.5) within group (order by gap) into v_gap from g where gap > 7;
    v_days := v_prog.stamps_needed / 1.2 * coalesce(v_gap, 0);
    if v_days > 120 then
      insert into night_shift_ideas (shop_id, run_id, kind, title, why, cost, predicted, payload)
      values (p_shop_id, v_run, 'tuning', format('Lower your reward from %s to %s stamps?', v_prog.stamps_needed, v_prog.stamps_needed - 1),
        format('Casual customers take about %s days to earn one now. At %s it’s about %s.', round(v_days), v_prog.stamps_needed - 1,
               round((v_prog.stamps_needed - 1) / 1.2 * v_gap)),
        round(coalesce(v_prog.reward_cost, 1.5) * 4, 2), 0, jsonb_build_object('stamps_needed', v_prog.stamps_needed - 1));
    end if;
  end if;

  ---- on shift: run what fits the budget (never reward tuning, that always asks)
  if v_set.enabled and v_set.mode = 'auto' then
    for r in select * from night_shift_ideas where run_id = v_run and status = 'pending' and kind <> 'tuning' order by cost loop
      if v_spent + r.cost <= v_set.weekly_budget then
        perform night_shift_apply_idea(r.id);
        v_spent := v_spent + r.cost;
        v_notes := v_notes || jsonb_build_object('kind', 'did', 'title', format('I did it: %s.', lower(left(r.title, 1)) || substr(r.title, 2)), 'body', format('About $%s, within your $%s a week.', round(r.cost), round(v_set.weekly_budget)));
      end if;
    end loop;
  end if;
  for r in select * from night_shift_ideas where run_id = v_run and status = 'pending' loop
    v_notes := v_notes || jsonb_build_object('kind', 'draft', 'title', format('I drafted: %s.', lower(left(r.title, 1)) || substr(r.title, 2)), 'body', 'It needs your OK below.');
  end loop;

  ---- what night shift has earned over the last 30 days
  select coalesce(sum(greatest(visits - expected, 0)), 0) into v_ns_extra
    from deal_results(p_shop_id) d join stamp_promos p on p.id = d.id
   where p.night_shift and d.starts_at > now() - interval '30 days';
  select v_ns_extra + coalesce(sum(greatest(visits - expected, 0)), 0) into v_ns_extra
    from offer_results(p_shop_id) d join offers o on o.id = d.id
   where o.night_shift and d.starts_at > now() - interval '30 days';
  select coalesce(sum(cost), 0) into v_ns_cost from night_shift_ideas
   where shop_id = p_shop_id and status = 'applied' and decided_at > now() - interval '30 days';

  update night_shift_runs set notes = v_notes,
    stats = jsonb_build_object('extra30', round(v_ns_extra), 'spent30', round(v_ns_cost, 2), 'bill', round(v_bill, 2),
                               'value30', round(v_ns_extra * v_bill), 'spentWeek', round(v_spent, 2), 'budget', v_set.weekly_budget)
   where id = v_run;
  return v_run;
end;
$$;
revoke all on function night_shift_plan(uuid) from public, anon;
grant execute on function night_shift_plan(uuid) to authenticated;

-- approve or skip one idea from the dashboard
create or replace function night_shift_decide(p_idea_id uuid, p_approve boolean)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  i night_shift_ideas%rowtype;
begin
  select * into i from night_shift_ideas where id = p_idea_id;
  if not found then raise exception 'That idea is gone.'; end if;
  if not is_shop_manager(i.shop_id) then raise exception 'Only owners and managers can decide.'; end if;
  if i.status <> 'pending' then return i.status; end if;
  if p_approve then
    perform night_shift_apply_idea(i.id);
    return 'applied';
  end if;
  update night_shift_ideas set status = 'skipped', decided_at = now() where id = i.id;
  return 'skipped';
end;
$$;
revoke all on function night_shift_decide(uuid, boolean) from public, anon;
grant execute on function night_shift_decide(uuid, boolean) to authenticated;

-- the honest check: people it reached vs people it held back, who came back within 14 days
create or replace function night_shift_proof(p_shop_id uuid)
returns jsonb
language sql stable
security definer
set search_path = public
as $$
  with t as (
    select t.*, exists (
      select 1 from stamps s where s.membership_id = t.membership_id and s.reason = 'purchase'
        and s.created_at > t.created_at and s.created_at < t.created_at + interval '14 days') as back
    from night_shift_targets t join offers o on o.id = t.offer_id
    where o.shop_id = p_shop_id and t.created_at > now() - interval '60 days'
      and exists (select 1 from shop_members where shop_id = p_shop_id and user_id = auth.uid())
  )
  select jsonb_build_object(
    'reached', count(*) filter (where not held_back),
    'reachedBack', count(*) filter (where not held_back and back),
    'held', count(*) filter (where held_back),
    'heldBack', count(*) filter (where held_back and back))
  from t;
$$;
revoke all on function night_shift_proof(uuid) from public, anon;
grant execute on function night_shift_proof(uuid) to authenticated;

-- every shop that turned it on
create or replace function night_shift_all()
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  s uuid;
  n int := 0;
begin
  for s in select shop_id from night_shift_settings where enabled loop
    begin
      perform night_shift_plan(s);
      n := n + 1;
    exception when others then
      raise warning 'night shift failed for %: %', s, sqlerrm; -- one bad shop never stops the rest
    end;
  end loop;
  return n;
end;
$$;
revoke all on function night_shift_all() from public, anon, authenticated;

-- run it every night at 11:02 PM pacific (07:02 utc). needs pg_cron, which supabase has.
-- if it's not on, turn it on under database > extensions and run this block again
do $do$
begin
  create extension if not exists pg_cron;
  perform cron.unschedule('tapstack-night-shift') where exists (select 1 from cron.job where jobname = 'tapstack-night-shift');
  perform cron.schedule('tapstack-night-shift', '2 7 * * *', 'select night_shift_all()');
exception when others then
  raise notice 'pg_cron is not available here, so night shift won''t run on its own yet: %', sqlerrm;
end
$do$;
