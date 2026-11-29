-- 033: pause the card. while paused nobody earns or redeems, balances stay put.
-- done with triggers so every way in (counter, transfers, app redeem requests) is covered
-- without rewriting give_stamps / redeem_reward again

alter table shops add column if not exists paused_at timestamptz;

-- blocks new stamps and redemptions at a paused shop. corrections still go through
-- so staff can fix a mistake while paused
create or replace function block_when_paused()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_paused timestamptz;
begin
  -- nested on purpose: redemptions have no reason column, so only look at it on stamps
  if tg_table_name = 'stamps' then
    if to_jsonb(new) ->> 'reason' = 'correction' then
      return new;
    end if;
  end if;
  select s.paused_at into v_paused
    from memberships m join shops s on s.id = m.shop_id
   where m.id = new.membership_id;
  if v_paused is not null then
    raise exception 'This card is paused right now. Stamps and rewards are saved for when it’s back.';
  end if;
  return new;
end;
$$;

drop trigger if exists stamps_paused on stamps;
create trigger stamps_paused before insert on stamps
  for each row execute function block_when_paused();
drop trigger if exists redemptions_paused on redemptions;
create trigger redemptions_paused before insert on redemptions
  for each row execute function block_when_paused();
drop trigger if exists redemption_requests_paused on redemption_requests;
create trigger redemption_requests_paused before insert on redemption_requests
  for each row execute function block_when_paused();

-- only owners can pause or resume
create or replace function set_shop_paused(p_shop_id uuid, p_paused boolean)
returns timestamptz
language plpgsql
security definer
set search_path = public
as $$
declare
  v_at timestamptz;
begin
  if not exists (select 1 from shop_members
                 where shop_id = p_shop_id and user_id = auth.uid() and role = 'owner') then
    raise exception 'Only owners can pause the card.';
  end if;
  update shops set paused_at = case when p_paused then coalesce(paused_at, now()) end
   where id = p_shop_id
  returning paused_at into v_at;
  return v_at;
end;
$$;
revoke all on function set_shop_paused(uuid, boolean) from public, anon;
grant execute on function set_shop_paused(uuid, boolean) to authenticated;
