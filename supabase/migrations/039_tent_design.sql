-- 039: table tents get their own design. every column null = follow the poster studio
alter table poster_designs add column if not exists tent_headline text check (length(tent_headline) <= 60);
alter table poster_designs add column if not exists tent_back text check (length(tent_back) <= 60);
alter table poster_designs add column if not exists tent_cta text check (length(tent_cta) <= 40);
alter table poster_designs add column if not exists tent_color text check (tent_color ~ '^#[0-9A-Fa-f]{6}$');
alter table poster_designs add column if not exists tent_scheme text
  check (tent_scheme in ('bold', 'soft', 'deep', 'paper', 'pop', 'duo'));
alter table poster_designs add column if not exists tent_font text
  check (tent_font in ('grotesk', 'clean', 'space', 'heavy', 'condensed', 'wide',
    'serif', 'elegant', 'display', 'editorial', 'mono', 'script', 'marker', 'retro'));
alter table poster_designs add column if not exists tent_steps boolean not null default true; -- the 3 little steps on the back
