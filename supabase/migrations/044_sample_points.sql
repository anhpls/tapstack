-- 044: the sample shops were all stamp cards (seed came before points). switch some to
-- points with a reward ladder so the hub shows both kinds. test shops only, real shops untouched.
-- existing sample stamps just count as points from here on (1 stamp = 1 point)

with ladder(shop, points, name) as (values
  ('Oii Sushi',   100, 'Free miso soup'), ('Oii Sushi',   250, 'Free hand roll'), ('Oii Sushi',   500, 'Free sushi platter'),
  ('YunTea',       80, 'Free topping'),   ('YunTea',      160, 'Free drink'),     ('YunTea',      320, 'Free drink + snack'),
  ('85°C Bakery',  60, 'Free egg tart'),  ('85°C Bakery', 150, 'Free cake slice'), ('85°C Bakery', 300, 'Free whole cake'),
  ('Pho Corner',  120, 'Free spring rolls'), ('Pho Corner', 300, 'Free bowl of pho'), ('Pho Corner', 600, 'Dinner for two')
)
insert into reward_levels (shop_id, points, name)
select s.id, l.points, l.name
from ladder l join shops s on s.name = l.shop and s.is_test and not s.is_demo
-- only shops still on stamps, so a shop you already moved to points keeps its own ladder
join stamp_programs p on p.shop_id = s.id and p.earn_type = 'visit'
on conflict (shop_id, points) do nothing;

-- the program points at its first rung, saved the same way the rewards page saves a points program
update stamp_programs p
   set earn_type = 'spend', points_per_dollar = 1,
       stamps_needed = least(50, f.points), reward = f.name -- the column caps at 50, same as the rewards page
  from shops s,
       lateral (select points, name from reward_levels r where r.shop_id = s.id order by points limit 1) f
 where p.shop_id = s.id and s.is_test and not s.is_demo
   and s.name in ('Oii Sushi', 'YunTea', '85°C Bakery', 'Pho Corner')
   and p.earn_type = 'visit';
