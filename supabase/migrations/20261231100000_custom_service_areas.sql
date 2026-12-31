alter table public.service_areas add column if not exists latitude double precision;
alter table public.service_areas add column if not exists longitude double precision;
update public.service_areas set latitude=case name when 'Mittoor' then 13.2118 when 'Chittoor Town' then 13.20604 when 'Dwarakanagar' then 13.22196 when 'Greamspet' then 13.19255 when 'Murakambattu' then 13.24662 else latitude end,
longitude=case name when 'Mittoor' then 79.10161 when 'Chittoor Town' then 79.08833 when 'Dwarakanagar' then 79.09727 when 'Greamspet' then 79.09271 when 'Murakambattu' then 79.11786 else longitude end;
