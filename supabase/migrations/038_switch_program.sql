-- 038: switching between stamps and points converts balances instead of copying them 1 for 1.
-- "keep" keeps everyone's share of the way to their reward (62 of 100 pts -> 6 of 10 stamps),
-- "reset" starts everyone at 0. done as correction rows, so it never counts as a visit

create or replace function convert_balances(p_shop_id uuid, p_mode text, p_from_needed int, p_to_needed int)
returns int
language plpgsql
security definer
set search_path = public
as $$
declare
  v_card memberships%rowtype;
  v_old int;
  v_new int;
  v_changed int := 0;
begin
  if not is_shop_manager(p_shop_id) then
    raise exception 'Only owners and managers can change rewards.';
  end if;
  if p_mode not in ('keep', 'reset') then raise exception 'Pick how balances carry over.'; end if;
  if p_from_needed < 1 or p_to_needed < 1 then raise exception 'Reward sizes look off.'; end if;

  for v_card in select * from memberships where shop_id = p_shop_id loop
    v_old := balance(v_card);
    if v_old <= 0 then continue; end if;
    v_new := case when p_mode = 'reset' then 0
                  -- round down so nobody gains, but a full card stays full
                  else least(p_to_needed, floor(v_old::numeric * p_to_needed / p_from_needed)::int) end;
    if v_new = v_old then continue; end if;
    insert into stamps (membership_id, given_by, reason, amount)
    values (v_card.id, auth.uid(), 'correction', v_new - v_old);
    v_changed := v_changed + 1;
  end loop;
  return v_changed;
end;
$$;
revoke all on function convert_balances(uuid, text, int, int) from public, anon;
grant execute on function convert_balances(uuid, text, int, int) to authenticated;
