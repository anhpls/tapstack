-- 043: the hub. personal cards were only paper punch cards waiting to be checked.
-- now they can also be another program's member card (cava, 85c, starbucks...):
-- a number or barcode tapstack shows at the register. points stay in that brand's app

alter table personal_cards add column if not exists kind text not null default 'paper'
  check (kind in ('paper', 'program'));
alter table personal_cards add column if not exists member_code text
  check (length(member_code) between 3 and 64);
alter table personal_cards add column if not exists code_format text
  check (code_format in ('barcode', 'qr', 'number', 'phone'));
alter table personal_cards add column if not exists color_hex text
  check (color_hex ~ '^#[0-9A-Fa-f]{6}$');

-- a program card needs its code, a paper card doesn't
alter table personal_cards drop constraint if exists program_needs_code;
alter table personal_cards add constraint program_needs_code
  check (kind <> 'program' or (member_code is not null and code_format is not null));
