-- Arogya Relay: Synthetic Seed Data for One Demo District (Sundargarh, Odisha)
-- Safe to run repeatedly (uses ON CONFLICT / deterministic UUIDs)

insert into public.facilities (
  id, code, name, facility_type, district, block_or_area, phone,
  snakebite_capable, antivenom_available, antivenom_vials_reported, receiving_capable,
  antivenom_updated_at, distance_order
) values
  (
    '11111111-1111-4111-8111-111111111101',
    'HOSP-CHC-KUTRA',
    'CHC Kutra Community Health Centre',
    'hospital',
    'Sundargarh',
    'Kutra Block (12 km from Kutra Bazar)',
    '+91 6622 241108',
    true, true, 14, true,
    now() - interval '18 minutes',
    1
  ),
  (
    '11111111-1111-4111-8111-111111111102',
    'HOSP-SDH-RAJGANGPUR',
    'Sub-Divisional Hospital Rajgangpur',
    'hospital',
    'Sundargarh',
    'Rajgangpur Town (22 km)',
    '+91 6624 220102',
    true, true, 24, true,
    now() - interval '35 minutes',
    2
  ),
  (
    '11111111-1111-4111-8111-111111111103',
    'HOSP-DHH-SUNDARGARH',
    'District Headquarters Hospital Sundargarh',
    'hospital',
    'Sundargarh',
    'Sundargarh Town (36 km)',
    '+91 6622 272201',
    true, true, 42, true,
    now() - interval '12 minutes',
    3
  ),
  (
    '22222222-2222-4222-8222-222222222201',
    'BC-SUNDARGARH-DHH',
    'Sundargarh District Blood Centre',
    'blood_centre',
    'Sundargarh',
    'DHH Campus, Sundargarh',
    '+91 6622 272555',
    false, false, 0, false,
    null,
    1
  ),
  (
    '22222222-2222-4222-8222-222222222202',
    'BC-ROURKELA-IGH',
    'Rourkela Red Cross Blood Centre',
    'blood_centre',
    'Sundargarh',
    'Sector 19, Rourkela',
    '+91 6612 510444',
    false, false, 0, false,
    null,
    2
  ),
  (
    '22222222-2222-4222-8222-222222222203',
    'BC-RAJGANGPUR-UNIT',
    'Rajgangpur Regional Blood Storage Unit',
    'blood_centre',
    'Sundargarh',
    'Station Road, Rajgangpur',
    '+91 6624 221909',
    false, false, 0, false,
    null,
    3
  )
on conflict (id) do update set
  name = excluded.name,
  phone = excluded.phone,
  snakebite_capable = excluded.snakebite_capable,
  antivenom_available = excluded.antivenom_available,
  antivenom_vials_reported = excluded.antivenom_vials_reported,
  receiving_capable = excluded.receiving_capable,
  antivenom_updated_at = excluded.antivenom_updated_at,
  distance_order = excluded.distance_order;

-- Antivenom inventory rows for snakebite-capable hospitals
insert into public.inventory (
  facility_id, item_category, blood_group, component, units_reported, available, note, updated_at
) values
  ('11111111-1111-4111-8111-111111111101', 'antivenom', null, null, 14, true, 'Polyvalent ASV vials in emergency fridge', now() - interval '18 minutes'),
  ('11111111-1111-4111-8111-111111111102', 'antivenom', null, null, 24, true, 'Polyvalent ASV vials + 24x7 duty doctor', now() - interval '35 minutes'),
  ('11111111-1111-4111-8111-111111111103', 'antivenom', null, null, 42, true, 'ICU + Polyvalent ASV stock', now() - interval '12 minutes')
on conflict (facility_id) where item_category = 'antivenom' do update set
  units_reported = excluded.units_reported,
  available = excluded.available,
  note = excluded.note,
  updated_at = excluded.updated_at;

-- Blood inventory rows across the 3 demo blood centres in Sundargarh district
insert into public.inventory (
  facility_id, item_category, blood_group, component, units_reported, available, note, updated_at
) values
  -- Sundargarh District Blood Centre (has O- PRC 3 units, O+ PRC 8, A+ PRC 5, B+ Platelets 4)
  ('22222222-2222-4222-8222-222222222201', 'blood', 'O-', 'packed_red_cells', 3, true, 'Verified morning stock count', now() - interval '25 minutes'),
  ('22222222-2222-4222-8222-222222222201', 'blood', 'O+', 'packed_red_cells', 8, true, 'Standard cross-match queue open', now() - interval '25 minutes'),
  ('22222222-2222-4222-8222-222222222201', 'blood', 'A+', 'packed_red_cells', 5, true, 'Ready for requisition', now() - interval '40 minutes'),
  ('22222222-2222-4222-8222-222222222201', 'blood', 'B+', 'platelets', 4, true, 'Random donor platelets', now() - interval '50 minutes'),
  ('22222222-2222-4222-8222-222222222201', 'blood', 'AB+', 'plasma', 6, true, 'FFP stored at -30C', now() - interval '1 hour'),

  -- Rourkela Red Cross Blood Centre (has O- PRC 5 units, O- Plasma 2, B- PRC 2, O+ Platelets 6)
  ('22222222-2222-4222-8222-222222222202', 'blood', 'O-', 'packed_red_cells', 5, true, '24x7 issue counter active', now() - interval '14 minutes'),
  ('22222222-2222-4222-8222-222222222202', 'blood', 'O-', 'plasma', 2, true, 'Fresh frozen plasma', now() - interval '30 minutes'),
  ('22222222-2222-4222-8222-222222222202', 'blood', 'B-', 'packed_red_cells', 2, true, 'Rare group reserve', now() - interval '45 minutes'),
  ('22222222-2222-4222-8222-222222222202', 'blood', 'O+', 'platelets', 6, true, 'Platelet concentrate', now() - interval '20 minutes'),

  -- Rajgangpur Regional Blood Storage Unit (has O- PRC 1 unit, O+ PRC 4, A- PRC 2)
  ('22222222-2222-4222-8222-222222222203', 'blood', 'O-', 'packed_red_cells', 1, true, 'Single unit in storage fridge', now() - interval '55 minutes'),
  ('22222222-2222-4222-8222-222222222203', 'blood', 'O+', 'packed_red_cells', 4, true, 'Routine storage', now() - interval '55 minutes'),
  ('22222222-2222-4222-8222-222222222203', 'blood', 'A-', 'packed_red_cells', 2, true, 'Routine storage', now() - interval '1 hour 15 minutes')
on conflict (facility_id, blood_group, component) where item_category = 'blood' do update set
  units_reported = excluded.units_reported,
  available = excluded.available,
  note = excluded.note,
  updated_at = excluded.updated_at;
