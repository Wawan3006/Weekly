-- ============================================================================
-- 001_seed_reference_data.sql
-- Bootstrap reference data: one Country/Region/Crop/CropYear/Program plus the
-- standard Activity Categories and Photo categories used by the UI.
--
-- This is intentionally "Indonesia coffee" as the FIRST configured
-- tenant/program (per Section 28), not a hard-coded assumption — an
-- Administrator can add more Countries/Regions/Crops/Programs at any time
-- from the Admin UI without touching code.
-- ============================================================================

INSERT INTO Countries (CountryCode, CountryName)
VALUES ('IDN', 'Indonesia')
ON CONFLICT (CountryCode) DO NOTHING;

INSERT INTO Crops (CropName) VALUES ('Coffee - Arabica'), ('Coffee - Robusta')
ON CONFLICT DO NOTHING;

INSERT INTO CropYears (CropYearLabel, StartDate, EndDate)
VALUES ('2026', '2026-01-01', '2026-12-31')
ON CONFLICT DO NOTHING;

INSERT INTO Programs (ProgramName, ProgramType) VALUES
  ('4C Code of Conduct', 'certification'),
  ('Rainforest Alliance', 'certification'),
  ('EUDR', 'traceability'),
  ('Sustainability Monitoring', 'sustainability'),
  ('Internal Reporting', 'internal')
ON CONFLICT DO NOTHING;

INSERT INTO Regions (CountryID, RegionName, Province)
SELECT CountryID, 'Lampung', 'Lampung' FROM Countries WHERE CountryCode = 'IDN'
ON CONFLICT DO NOTHING;

INSERT INTO ActivityCategories (CategoryCode, CategoryLabel, RequiresGPS, SortOrder) VALUES
  ('farmer_visit',            'Farmer Visit',              TRUE,  1),
  ('farmer_training',         'Farmer Training',           TRUE,  2),
  ('supplier_visit',          'Supplier Visit',            TRUE,  3),
  ('farm_plot_visit',         'Farm/Plot Visit',           TRUE,  4),
  ('internal_meeting',        'Internal Meeting',          FALSE, 5),
  ('field_inspection',        'Field Inspection',          TRUE,  6),
  ('crop_monitoring',         'Crop Monitoring',           TRUE,  7),
  ('certification_activity',  'Certification Activity',    TRUE,  8),
  ('sustainability_activity', 'Sustainability Activity',   FALSE, 9),
  ('other',                   'Other',                     FALSE, 10)
ON CONFLICT (CategoryCode) DO NOTHING;

INSERT INTO AppConfig (ConfigKey, ConfigValue) VALUES
  ('report_week_start_day', 'monday'),
  ('email_subject_template', 'Agronomist Weekly Report – Week {week} – {agronomist} – {region}'),
  ('photo_max_dimension_px', '1600'),
  ('photo_jpeg_quality', '0.72')
ON CONFLICT (ConfigKey) DO NOTHING;
