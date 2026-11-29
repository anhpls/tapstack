-- 034: birthday week. customers save month + day once (no year), every shop can celebrate it,
-- and no shop ever reads the date. shops only ever learn "it's this member's birthday week"

-- 1. one row per person, only they can see or change it
create table if not exists birthdays (
  user_id uuid primary key references auth.users on delete cascade default auth.uid(),
  month smallint not null check (month between 1 and 12),
  day smallint not null check (day between 1 and 31),
  updated_at timestamptz not null default now(),
  -- no feb 30, apr 31 and friends. 2000 is a leap year so feb 29 is allowed
  check (make_date(2000, month, day) is not null)
);
alter table birthdays enable row level security;
drop policy if exists "see own birthday" on birthdays;
create policy "see own birthday" on birthdays for select using (auth.uid() = user_id);
drop policy if exists "add own birthday" on birthdays;
create policy "add own birthday" on birthdays for insert with check (auth.uid() = user_id);
drop policy if exists "edit own birthday" on birthdays;
create policy "edit own birthday" on birthdays for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
drop policy if exists "remove own birthday" on birthdays;
create policy "remove own birthday" on birthdays for delete using (auth.uid() = user_id);

-- 2. is today inside this person's birthday week (3 days before to 3 days after) in this time zone?
-- feb 29 birthdays count as feb 28 in other years
create or replace function in_birthday_week(p_user_id uuid, p_tz text, p_days int default 0)
returns boolean
language sql stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from birthdays b,
         generate_series(-3 + p_days, 3 + p_days) g,
         lateral (select (now() at time zone p_tz)::date + g as d) x
    where b.user_id = p_user_id
      and (
        (extract(month from x.d) = b.month and extract(day from x.d) = b.day)
        or (b.month = 2 and b.day = 29 and extract(month from x.d) = 2 and extract(day from x.d) = 28
            and not (extract(year from x.d)::int % 4 = 0
                     and (extract(year from x.d)::int % 100 <> 0 or extract(year from x.d)::int % 400 = 0)))
      )
  );
$$;
-- only used inside other functions, nobody calls it directly
revoke all on function in_birthday_week(uuid, text, int) from public, anon, authenticated;

-- 3. deals can target birthday week
alter table stamp_promos drop constraint if exists stamp_promos_audience_check;
alter table stamp_promos add constraint stamp_promos_audience_check
  check (audience in ('everyone', 'new', 'drifting', 'birthday'));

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
      or (p.audience = 'birthday' and in_birthday_week(p_card.user_id, s.timezone))
    );
$$;

-- 4. what the shop gets to know: counts, and which cards are in birthday week right now. never dates
create or replace function shop_birthdays(p_shop_id uuid)
returns jsonb
language plpgsql stable
security definer
set search_path = public
as $$
declare
  v_tz text;
begin
  if not exists (select 1 from shop_members where shop_id = p_shop_id and user_id = auth.uid()) then
    raise exception 'You are not staff at this shop.';
  end if;
  select timezone into v_tz from shops where id = p_shop_id;

  return jsonb_build_object(
    'members', (select count(*) from memberships where shop_id = p_shop_id and hidden_at is null),
    'saved', (select count(*) from memberships m join birthdays b on b.user_id = m.user_id
              where m.shop_id = p_shop_id and m.hidden_at is null),
    -- birthday weeks starting in the next 7 days (the middle of the week lands 3 to 10 days out)
    'upcoming', (select count(*) from memberships m
                 where m.shop_id = p_shop_id and m.hidden_at is null
                   and not in_birthday_week(m.user_id, v_tz)
                   and in_birthday_week(m.user_id, v_tz, 7)),
    'thisWeek', coalesce((select jsonb_agg(m.id) from memberships m
                          where m.shop_id = p_shop_id and m.hidden_at is null
                            and in_birthday_week(m.user_id, v_tz)), '[]'::jsonb)
  );
end;
$$;
revoke all on function shop_birthdays(uuid) from public, anon;
grant execute on function shop_birthdays(uuid) to authenticated;
