// ============================================================================
// data-seed.js — demo/offline-mode seed data.
// Used by auth.js (demo login) and app.js (first-run IndexedDB seeding) so
// the app is fully explorable before a backend/database is connected, and
// remains usable offline even after one is connected.
// ============================================================================

export const DEMO_USERS = [
  { UserID: 'U-AGR-001', Name: 'Dewi Anggraini', Email: 'agronomist1@example.com', Role: 'agronomist', RegionID: 'R-LAMPUNG', Region: 'Lampung', CountryID: 'C-IDN', Country: 'Indonesia', password: 'demo1234' },
  { UserID: 'U-AGR-002', Name: 'Budi Santoso', Email: 'agronomist2@example.com', Role: 'agronomist', RegionID: 'R-LAMPUNG', Region: 'Lampung', CountryID: 'C-IDN', Country: 'Indonesia', password: 'demo1234' },
  { UserID: 'U-MGR-001', Name: 'Rudi Hartono', Email: 'manager1@example.com', Role: 'manager', RegionID: 'R-LAMPUNG', Region: 'Lampung', CountryID: 'C-IDN', Country: 'Indonesia', password: 'demo1234' },
  { UserID: 'U-ADM-001', Name: 'Siti Nurhaliza', Email: 'admin1@example.com', Role: 'admin', RegionID: 'R-LAMPUNG', Region: 'Lampung', CountryID: 'C-IDN', Country: 'Indonesia', password: 'demo1234' },
];

export const REGIONS = [
  { RegionID: 'R-LAMPUNG', RegionName: 'Lampung', Province: 'Lampung', CountryID: 'C-IDN' },
  { RegionID: 'R-ACEH', RegionName: 'Aceh Gayo', Province: 'Aceh', CountryID: 'C-IDN' },
];

export const CROPS = [
  { CropID: 'CR-ARABICA', CropName: 'Coffee - Arabica' },
  { CropID: 'CR-ROBUSTA', CropName: 'Coffee - Robusta' },
];

export const PROGRAMS = [
  { ProgramID: 'P-4C', ProgramName: '4C Code of Conduct', ProgramType: 'certification' },
  { ProgramID: 'P-RA', ProgramName: 'Rainforest Alliance', ProgramType: 'certification' },
  { ProgramID: 'P-EUDR', ProgramName: 'EUDR', ProgramType: 'traceability' },
  { ProgramID: 'P-SUS', ProgramName: 'Sustainability Monitoring', ProgramType: 'sustainability' },
];

export const SEED_FARMERS = [
  { FarmerID: 'F-0001', FarmerCode: 'LPB-001', FarmerName: 'Slamet Riyadi', Phone: '0812-1111-0001', Village: 'Sekincau', District: 'Sekincau', Regency: 'Lampung Barat', Province: 'Lampung', FarmerGroup: 'Tani Makmur', FarmArea: 1.5, CoffeeType: 'Arabica', Variety: 'Sigararutang' },
  { FarmerID: 'F-0002', FarmerCode: 'TGM-002', FarmerName: 'Marni Wulandari', Phone: '0812-1111-0002', Village: 'Gisting', District: 'Gisting', Regency: 'Tanggamus', Province: 'Lampung', FarmerGroup: 'Sumber Rejeki', FarmArea: 0.8, CoffeeType: 'Robusta', Variety: 'BP 42' },
  { FarmerID: 'F-0003', FarmerCode: 'LPB-003', FarmerName: 'Agus Purnomo', Phone: '0812-1111-0003', Village: 'Sekincau', District: 'Sekincau', Regency: 'Lampung Barat', Province: 'Lampung', FarmerGroup: 'Tani Makmur', FarmArea: 2.1, CoffeeType: 'Arabica', Variety: 'Andungsari' },
];

export const SEED_SUPPLIERS = [
  { SupplierID: 'S-0001', SupplierName: 'CV Sumber Tani Lampung', ContactPerson: 'Hendra Wijaya', Phone: '0813-2222-0001', Location: 'Bandar Lampung' },
  { SupplierID: 'S-0002', SupplierName: 'Koperasi Kopi Sekincau', ContactPerson: 'Yanto Prasetyo', Phone: '0813-2222-0002', Location: 'Sekincau, Lampung Barat' },
];

export const ACTIVITY_CATEGORIES = [
  { CategoryCode: 'farmer_visit', CategoryLabel: 'Farmer Visit', RequiresGPS: true },
  { CategoryCode: 'farmer_training', CategoryLabel: 'Farmer Training', RequiresGPS: true },
  { CategoryCode: 'supplier_visit', CategoryLabel: 'Supplier Visit', RequiresGPS: true },
  { CategoryCode: 'farm_plot_visit', CategoryLabel: 'Farm/Plot Visit', RequiresGPS: true },
  { CategoryCode: 'internal_meeting', CategoryLabel: 'Internal Meeting', RequiresGPS: false },
  { CategoryCode: 'field_inspection', CategoryLabel: 'Field Inspection', RequiresGPS: true },
  { CategoryCode: 'crop_monitoring', CategoryLabel: 'Crop Monitoring', RequiresGPS: true },
  { CategoryCode: 'certification_activity', CategoryLabel: 'Certification Activity', RequiresGPS: true },
  { CategoryCode: 'sustainability_activity', CategoryLabel: 'Sustainability Activity', RequiresGPS: false },
  { CategoryCode: 'other', CategoryLabel: 'Other', RequiresGPS: false },
];
