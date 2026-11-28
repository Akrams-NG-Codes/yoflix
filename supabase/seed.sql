insert into public.roles(name,permissions) values('customer','{"browse":true,"profile":true}'::jsonb) on conflict(name) do update set permissions=excluded.permissions;

insert into public.genres(name,slug) values
('Drama','drama'),('Action','action'),('Comedy','comedy'),('Thriller','thriller'),('Adventure','adventure'),('Romance','romance'),('Documentary','documentary'),('Family','family'),('Animation','animation') on conflict(slug) do nothing;

insert into public.countries(name,iso2) values('Uganda','UG'),('Kenya','KE'),('Tanzania','TZ'),('Rwanda','RW'),('Nigeria','NG'),('United States','US') on conflict(iso2) do nothing;

insert into public.languages(name,iso2) values('English','en'),('Luganda','lg'),('Swahili','sw'),('French','fr') on conflict(iso2) do nothing;
