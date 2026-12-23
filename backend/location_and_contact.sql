alter table properties
  add column if not exists contact_name text,
  add column if not exists contact_phone text,
  add column if not exists latitude double precision,
  add column if not exists longitude double precision;
