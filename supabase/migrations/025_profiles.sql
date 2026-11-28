-- display names, one row per person
create table if not exists profiles (
  user_id uuid primary key references auth.users on delete cascade default auth.uid(),
  display_name text check (length(trim(display_name)) between 1 and 40),
  updated_at timestamptz not null default now()
);
alter table profiles enable row level security;

-- you can only see and edit your own (teammates see names through shop_team below)
drop policy if exists "see own profile" on profiles;
create policy "see own profile" on profiles for select using (auth.uid() = user_id);
drop policy if exists "add own profile" on profiles;
create policy "add own profile" on profiles for insert with check (auth.uid() = user_id);
drop policy if exists "edit own profile" on profiles;
create policy "edit own profile" on profiles for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- shop_team now returns names too. changing what a function returns needs a drop first
drop function if exists shop_team(uuid);
create function shop_team(p_shop_id uuid)
returns table (user_id uuid, email text, name text, role shop_role, is_you boolean)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_shop_manager(p_shop_id) then
    raise exception 'Only owners and managers can see the team.';
  end if;
  return query
    select sm.user_id, u.email::text, p.display_name, sm.role, sm.user_id = auth.uid()
    from shop_members sm
    join auth.users u on u.id = sm.user_id
    left join profiles p on p.user_id = sm.user_id -- left join so people without a name still show
    where sm.shop_id = p_shop_id
    order by sm.role, coalesce(p.display_name, u.email);
end; $$;

-- dropping the function dropped its permissions too, so set them again
revoke execute on function shop_team(uuid) from public, anon;
grant execute on function shop_team(uuid) to authenticated;
