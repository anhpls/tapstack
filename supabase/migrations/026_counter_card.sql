-- everything the counter screen needs about one card, in one call
create or replace function counter_card(p_shop_id uuid, p_member_number text)
returns table (
  member_number text,
  balance int,
  stamps_needed int,
  reward text,
  max_per_visit int,
  pending_code text
)
language sql stable
security invoker -- staff read rules still apply
set search_path = public
as $$
  select
    m.member_number,
    balance(m),
    p.stamps_needed,
    p.reward,
    p.max_stamps_per_visit,
    -- the code the customer is showing in the app, if they asked to redeem
    (select r.code from redemption_requests r
      where r.membership_id = m.id and r.status = 'pending' and r.expires_at > now()
      order by r.created_at desc limit 1)
  from memberships m
  join stamp_programs p on p.shop_id = m.shop_id
  where m.shop_id = p_shop_id
    and m.member_number = p_member_number
    and m.hidden_at is null; -- removed cards don't count
$$;
