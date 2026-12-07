-- Applied as migration v3_014_schools_details. Official schools list (manbas.co.il, ~4,000 schools) imported with address/phone/level/region.
alter table public.schools add column if not exists address text, add column if not exists phone text, add column if not exists level text, add column if not exists region text, add column if not exists source text;
create unique index if not exists schools_name_city_uq on public.schools (lower(name), coalesce(city, ''));
create index if not exists schools_city_idx on public.schools (city);
