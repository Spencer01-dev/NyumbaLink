INSERT INTO public.locations(county,town,estate)
SELECT v.county,v.town,v.estate FROM (VALUES
 ('Meru','Meru','Kiirua'),
 ('Meru','Meru','Meru Town'),
 ('Meru','Nkubu','Nkubu'),
 ('Meru','Maua','Maua'),
 ('Meru','Timau','Timau')
) AS v(county,town,estate)
WHERE NOT EXISTS (SELECT 1 FROM public.locations l
  WHERE l.county=v.county AND l.town=v.town AND l.estate=v.estate);

INSERT INTO public.property_categories(name,slug) VALUES
 ('Bedsitter','bedsitter'),
 ('Single Room','single-room'),
 ('Studio','studio'),
 ('One Bedroom','one-bedroom'),
 ('Two Bedroom','two-bedroom'),
 ('Three Bedroom','three-bedroom'),
 ('Four Bedroom+','four-bedroom-plus'),
 ('Maisonette','maisonette'),
 ('Bungalow','bungalow'),
 ('Villa','villa'),
 ('Furnished Apartment','furnished-apartment'),
 ('Shared Accommodation','shared-accommodation')
ON CONFLICT DO NOTHING;

INSERT INTO public.advertising_packages(name,duration_days,price)
SELECT v.name,v.days,v.price FROM (VALUES
 ('Featured 7 Days',7,200),
 ('Featured 14 Days',14,350),
 ('Premium 30 Days',30,600)
) AS v(name,days,price)
WHERE NOT EXISTS (SELECT 1 FROM public.advertising_packages a WHERE a.name=v.name);

INSERT INTO public.amenities(name) VALUES
 ('Water Supply'),('Electricity'),('Wi-Fi'),('Parking'),('Security'),
 ('Hot Shower'),('Balcony'),('Kitchen'),('Borehole'),('CCTV')
ON CONFLICT DO NOTHING;
