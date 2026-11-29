-- 037: offers. real discounts used at the counter (buy 1 get 1, % off, $ off, free add-on,
-- happy hour price). every number is the shop's choice. tied to the customer's tapstack card,
-- so there's no coupon code to print. optionally the customer shows a 4 digit code from the app

create table if not exists offers (
  id uuid primary key default gen_random_uuid(),
  shop_id uuid not null references shops on delete cascade,
  name text not null check (length(name) between 1 and 60),
  kind text not null check (kind in ('bogo', 'percent', 'amount', 'addon', 'price')),
  item text check (length(item) <= 60),           -- what it's on. null = anything
  free_item text check (length(free_item) <= 60), -- add-on: what they get free
  value numeric(7, 2) check (value >= 0 and value <= 10000), -- percent, dollars off, or the special price
  min_spend numeric(7, 2) check (min_spend >= 0 and min_spend <= 10000),
  cost_per_use numeric(7, 2) check (cost_per_use >= 0 and cost_per_use <= 1000), -- shop's own guess, for results
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  days_of_week int[] check (days_of_week <@ array[1, 2, 3, 4, 5, 6, 7]),
  start_time time,
  end_time time,
  audience text not null default 'everyone' check (audience in ('everyone', 'new', 'drifting', 'birthday')),
  limit_kind text not null default 'once' check (limit_kind in ('once', 'weekly', 'first', 'none')),
  limit_n int check (limit_n between 1 and 100000),
  require_code boolean not null default false,
  created_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check ((start_time is null and end_time is null) or (start_time is not null and end_time is not null and start_time < end_time)),
  check (kind <> 'percent' or (value between 1 and 90)),
  check (kind not in ('amount', 'price') or value is not null),
  check (limit_kind not in ('weekly', 'first') or limit_n is not null)
);
alter table offers enable row level security;
-- customers see offers in the app, staff see them at the counter
drop policy if exists "anyone sees offers" on offers;
create policy "anyone sees offers" on offers for select to authenticated using (true);
drop policy if exists "managers add offers" on offers;
create policy "managers add offers" on offers for insert with check (is_shop_manager(shop_id));
drop policy if exists "managers edit offers" on offers;
create policy "managers edit offers" on offers for update using (is_shop_manager(shop_id)) with check (is_shop_manager(shop_id));
drop policy if exists "managers remove offers" on offers;
create policy "managers remove offers" on offers for delete using (is_shop_manager(shop_id));

-- every time one gets used
create table if not exists offer_uses (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references offers on delete cascade,
  membership_id uuid not null references memberships on delete cascade,
  used_by uuid references auth.users on delete set null default auth.uid(),
  bill numeric(8, 2),
  created_at timestamptz not null default now()
);
create index if not exists offer_uses_offer on offer_uses (offer_id, created_at);
create index if not exists offer_uses_card on offer_uses (membership_id, offer_id);
alter table offer_uses enable row level security;
drop policy if exists "staff see offer uses" on offer_uses;
create policy "staff see offer uses" on offer_uses for select using (is_card_staff(membership_id));
drop policy if exists "customers see own offer uses" on offer_uses;
create policy "customers see own offer uses" on offer_uses for select
  using (exists (select 1 from memberships m where m.id = membership_id and m.user_id = auth.uid()));
-- paused shops can't use offers either
drop trigger if exists offer_uses_paused on offer_uses;
create trigger offer_uses_paused before insert on offer_uses for each row execute function block_when_paused();

-- the code a customer shows when they tap an offer in the app
create table if not exists offer_requests (
  id uuid primary key default gen_random_uuid(),
  offer_id uuid not null references offers on delete cascade,
  membership_id uuid not null references memberships on delete cascade,
  code text not null,
  status text not null default 'pending' check (status in ('pending', 'used', 'cancelled')),
  expires_at timestamptz not null default now() + interval '10 minutes',
  created_at timestamptz not null default now()
);
alter table offer_requests enable row level security;
drop policy if exists "customers see own offer codes" on offer_requests;
create policy "customers see own offer codes" on offer_requests for select
  using (exists (select 1 from memberships m where m.id = membership_id and m.user_id = auth.uid()));
drop policy if exists "staff see offer codes" on offer_requests;
create policy "staff see offer codes" on offer_requests for select using (is_card_staff(membership_id));

-- can this card use this offer right now? time window, who it's for, and limits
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

-- staff at the counter: what this customer can use right now
create or replace function card_offers(p_shop_id uuid, p_member_number text)
returns table (id uuid, name text, kind text, item text, free_item text, value numeric, min_spend numeric,
               require_code boolean, pending_code text)
language plpgsql stable
security definer
set search_path = public
as $$
declare
  v_card memberships%rowtype;
begin
  if not exists (select 1 from shop_members where shop_id = p_shop_id and user_id = auth.uid()) then
    raise exception 'You are not staff at this shop.';
  end if;
  select * into v_card from memberships where shop_id = p_shop_id and member_number = p_member_number and hidden_at is null;
  if not found then return; end if;
  return query
    select o.id, o.name, o.kind, o.item, o.free_item, o.value, o.min_spend, o.require_code,
           (select r.code from offer_requests r where r.offer_id = o.id and r.membership_id = v_card.id
              and r.status = 'pending' and r.expires_at > now() order by r.created_at desc limit 1)
    from offers o
    where o.shop_id = p_shop_id and offer_ok(o, v_card)
    order by o.created_at;
end;
$$;
revoke all on function card_offers(uuid, text) from public, anon;
grant execute on function card_offers(uuid, text) to authenticated;

-- staff tap "use" after ringing it up on their register
create or replace function use_offer(p_member_number text, p_offer_id uuid, p_code text default null, p_bill numeric default null)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card memberships%rowtype;
  v_offer offers%rowtype;
  v_req uuid;
  v_id uuid;
begin
  select * into v_card from memberships where member_number = p_member_number;
  if not found then raise exception 'No card with that number.'; end if;
  if not exists (select 1 from shop_members where shop_id = v_card.shop_id and user_id = auth.uid()) then
    raise exception 'You are not staff at this shop.';
  end if;
  if v_card.user_id = auth.uid() and not (select is_test from shops where id = v_card.shop_id) then
    raise exception 'You can''t use an offer on your own card.';
  end if;

  -- lock the offer so two registers can't both squeeze past "first 50" at the same moment
  select * into v_offer from offers where id = p_offer_id and shop_id = v_card.shop_id for update;
  if not found then raise exception 'That offer isn''t at this shop.'; end if;
  if not offer_ok(v_offer, v_card) then
    raise exception 'This offer isn''t available for this customer right now.';
  end if;
  if v_offer.min_spend is not null and p_bill is not null and p_bill < v_offer.min_spend then
    raise exception 'This offer needs a bill of at least $%.', v_offer.min_spend;
  end if;

  if v_offer.require_code then
    select id into v_req from offer_requests
     where offer_id = v_offer.id and membership_id = v_card.id and status = 'pending' and expires_at > now()
       and code = coalesce(p_code, '')
     order by created_at desc limit 1;
    if v_req is null then
      raise exception 'Ask them to tap the offer in the app and read you the code.';
    end if;
    update offer_requests set status = 'used' where id = v_req;
  end if;

  insert into offer_uses (offer_id, membership_id, used_by, bill)
  values (v_offer.id, v_card.id, auth.uid(), p_bill)
  returning id into v_id;
  return v_id;
end;
$$;
revoke all on function use_offer(text, uuid, text, numeric) from public, anon;
grant execute on function use_offer(text, uuid, text, numeric) to authenticated;

-- customers in the app: offers on their own card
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
  -- the time-of-day rules are left to the app to show ("tue to thu, 2 to 5 pm"),
  -- so an offer still shows in the morning for an afternoon happy hour
  return query
    select o.id, o.name, o.kind, o.item, o.free_item, o.value, o.min_spend, o.ends_at, o.days_of_week,
           o.start_time, o.end_time, o.limit_kind, o.limit_n, o.require_code
    from offers o
    where o.shop_id = v_card.shop_id and now() < o.ends_at and o.starts_at < now() + interval '7 days'
      and offer_ok((o.id, o.shop_id, o.name, o.kind, o.item, o.free_item, o.value, o.min_spend, o.cost_per_use,
                    greatest(o.starts_at, now() - interval '1 second'), o.ends_at, null, null, null,
                    o.audience, o.limit_kind, o.limit_n, o.require_code, o.created_at)::offers, v_card)
    order by o.ends_at;
end;
$$;
revoke all on function my_offers(uuid) from public, anon;
grant execute on function my_offers(uuid) to authenticated;

-- customers tap an offer: get a 4 digit code to show staff
create or replace function request_offer(p_membership_id uuid, p_offer_id uuid)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card memberships%rowtype;
  v_offer offers%rowtype;
  v_code text := lpad(floor(random() * 10000)::text, 4, '0');
begin
  select * into v_card from memberships where id = p_membership_id and user_id = auth.uid();
  if not found then raise exception 'Card not found.'; end if;
  select * into v_offer from offers where id = p_offer_id and shop_id = v_card.shop_id;
  if not found then raise exception 'That offer isn''t on this card.'; end if;
  if not offer_ok(v_offer, v_card) then
    raise exception 'This offer isn''t available right now. Check the days and times.';
  end if;
  update offer_requests set status = 'cancelled' where membership_id = v_card.id and offer_id = v_offer.id and status = 'pending';
  insert into offer_requests (offer_id, membership_id, code) values (v_offer.id, v_card.id, v_code);
  return v_code;
end;
$$;
revoke all on function request_offer(uuid, uuid) from public, anon;
grant execute on function request_offer(uuid, uuid) to authenticated;

-- how each offer did. cost is an estimate until a register connection reports real discounts
create or replace function offer_results(p_shop_id uuid)
returns table (id uuid, name text, kind text, starts_at timestamptz, ends_at timestamptz,
               uses int, people int, visits int, expected numeric, new_members int, came_back int, est_cost numeric)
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
  o as (
    select o.*, least(o.ends_at, now()) as until,
           greatest(1, ceil(extract(epoch from (least(o.ends_at, now()) - o.starts_at)) / 604800))::int as span
    from offers o where o.shop_id = p_shop_id and o.starts_at < now()
  ),
  spend as (select coalesce(spend_per_visit, 0) as avg from stamp_programs where shop_id = p_shop_id)
  select o.id, o.name, o.kind, o.starts_at, o.ends_at,
    (select count(*)::int from offer_uses u where u.offer_id = o.id),
    (select count(distinct u.membership_id)::int from offer_uses u where u.offer_id = o.id),
    (select count(*)::int from v where v.at >= o.starts_at and v.at < o.until),
    (select round(count(*)::numeric / 4, 1) from v cross join generate_series(1, 4) k
      where v.at >= o.starts_at - make_interval(days => 7 * (k + o.span - 1))
        and v.at <  o.until    - make_interval(days => 7 * (k + o.span - 1))),
    (select count(*)::int from memberships m where m.shop_id = p_shop_id and m.created_at >= o.starts_at and m.created_at < o.until),
    -- used it, then came back for another visit within 14 days
    (select count(distinct u.membership_id)::int from offer_uses u
      where u.offer_id = o.id and exists (
        select 1 from stamps s where s.membership_id = u.membership_id and s.reason = 'purchase'
          and s.created_at > u.created_at + interval '1 hour' and s.created_at < u.created_at + interval '14 days')),
    round(case o.kind
      when 'amount' then o.value * (select count(*) from offer_uses u where u.offer_id = o.id)
      when 'percent' then (select coalesce(sum(coalesce(u.bill, (select avg from spend))), 0) * o.value / 100
                            from offer_uses u where u.offer_id = o.id)
      else coalesce(o.cost_per_use, 0) * (select count(*) from offer_uses u where u.offer_id = o.id)
    end, 2)
  from o
  order by o.starts_at desc;
$$;
grant execute on function offer_results(uuid) to authenticated;

-- undo at the counter now covers offers too
create or replace function undo_last(p_member_number text)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card memberships%rowtype;
  v_visit uuid; v_visit_at timestamptz;
  v_red uuid; v_red_at timestamptz;
  v_use uuid; v_use_at timestamptz;
  v_last timestamptz;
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
  select id, created_at into v_use, v_use_at from offer_uses
   where membership_id = v_card.id and used_by = auth.uid() and created_at > now() - interval '2 minutes'
   order by created_at desc limit 1;

  v_last := greatest(v_visit_at, v_red_at, v_use_at);
  if v_last is null then
    raise exception 'Nothing to undo. Undo only works for 2 minutes.';
  end if;

  if v_use_at = v_last then
    delete from offer_uses where id = v_use;
  elsif v_red_at = v_last then
    delete from redemptions where id = v_red;
  else
    delete from stamps where visit_id = v_visit and membership_id = v_card.id;
    delete from receipts where (shop_id, receipt_key) = (
      select shop_id, receipt_key from receipts
       where membership_id = v_card.id and created_at >= v_visit_at - interval '5 seconds'
       order by created_at desc limit 1);
  end if;
  return balance(v_card);
end;
$$;

-- people waiting at the counter now includes offer codes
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
  select 'offer', q.code, m.member_number, 0, q.expires_at, q.created_at
  from offer_requests q join memberships m on m.id = q.membership_id
  where m.shop_id = p_shop_id and q.status = 'pending' and q.expires_at > now()
  union all
  select 'transfer', t.code, null, t.claimed_stamps, t.expires_at, t.created_at
  from transfer_requests t
  where t.shop_id = p_shop_id and t.status = 'pending' and t.expires_at > now()
  order by created_at;
$$;
