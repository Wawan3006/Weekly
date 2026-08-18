-- ============================================================================
-- Agronomist Weekly Report — relational schema (PostgreSQL)
--
-- Design notes:
--  * Every "operational scope" field (Country, Region, Crop, CropYear,
--    Program) is a normal configurable column, never a hard-coded enum, so
--    the system can expand beyond Indonesia / coffee / one program without
--    schema changes (see Section 28 of the spec: "Future Expansion").
--  * ActivityType-specific detail tables (FarmerVisits, FarmPlots, Trainings,
--    SupplierVisits) all hang off a single central Activities table via
--    ActivityID, so cross-activity queries (map, dashboards, weekly report
--    generation) can stay simple joins against one table.
--  * All primary keys are UUIDs so client (offline/IndexedDB) and server IDs
--    can be generated independently without collision, which is required for
--    offline-first sync.
--  * Soft config tables (Regions, Countries, Crops, CropYears, Programs,
--    ActivityCategories, EmailRecipients, AppConfig) are managed by the
--    Administrator role from the Admin UI.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto"; -- for gen_random_uuid()

-- ----------------------------------------------------------------------------
-- Configuration / reference tables (Administrator-managed)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS Countries (
  CountryID     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  CountryCode   VARCHAR(3)  NOT NULL UNIQUE,     -- e.g. 'IDN'
  CountryName   VARCHAR(100) NOT NULL,
  Active        BOOLEAN NOT NULL DEFAULT TRUE,
  CreatedAt     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS Regions (
  RegionID      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  CountryID     UUID REFERENCES Countries(CountryID),
  RegionName    VARCHAR(150) NOT NULL,
  Province      VARCHAR(150),
  Active        BOOLEAN NOT NULL DEFAULT TRUE,
  CreatedAt     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS Crops (
  CropID        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  CropName      VARCHAR(100) NOT NULL,           -- e.g. 'Coffee (Arabica)'
  Active        BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS CropYears (
  CropYearID    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  CropYearLabel VARCHAR(20) NOT NULL,            -- e.g. '2026/2027'
  StartDate     DATE NOT NULL,
  EndDate       DATE NOT NULL,
  Active        BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS Programs (
  ProgramID     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ProgramName   VARCHAR(150) NOT NULL,           -- e.g. '4C', 'Rainforest Alliance', 'EUDR'
  ProgramType   VARCHAR(50),                     -- 'certification' | 'sustainability' | 'traceability' | 'internal'
  Active        BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS ActivityCategories (
  CategoryID    UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  CategoryCode  VARCHAR(50) NOT NULL UNIQUE,     -- e.g. 'FARMER_VISIT'
  CategoryLabel VARCHAR(100) NOT NULL,           -- e.g. 'Farmer Visit'
  RequiresGPS   BOOLEAN NOT NULL DEFAULT TRUE,
  SortOrder     INT NOT NULL DEFAULT 0,
  Active        BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS EmailRecipients (
  RecipientID   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  RegionID      UUID REFERENCES Regions(RegionID), -- NULL = applies to all regions
  RecipientRole VARCHAR(20) NOT NULL DEFAULT 'CC', -- 'TO' | 'CC' | 'BCC'
  Name          VARCHAR(150),
  Email         VARCHAR(200) NOT NULL,
  Active        BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE IF NOT EXISTS AppConfig (
  ConfigKey     VARCHAR(100) PRIMARY KEY,
  ConfigValue   TEXT,
  UpdatedAt     TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- Users & auth
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS Users (
  UserID        UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  Name          VARCHAR(150) NOT NULL,
  Email         VARCHAR(200) NOT NULL UNIQUE,
  PasswordHash  VARCHAR(255) NOT NULL,
  Role          VARCHAR(20) NOT NULL DEFAULT 'agronomist', -- 'agronomist' | 'manager' | 'admin'
  RegionID      UUID REFERENCES Regions(RegionID),
  CountryID     UUID REFERENCES Countries(CountryID),
  Phone         VARCHAR(30),
  Active        BOOLEAN NOT NULL DEFAULT TRUE,
  CreatedAt     TIMESTAMPTZ NOT NULL DEFAULT now(),
  LastLoginAt   TIMESTAMPTZ
);

-- ----------------------------------------------------------------------------
-- Farmers & Suppliers (master data, reusable across visits/weeks/years)
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS Farmers (
  FarmerID      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  FarmerCode    VARCHAR(50),                     -- human-friendly local ID
  FarmerName    VARCHAR(150) NOT NULL,
  Phone         VARCHAR(30),
  Village       VARCHAR(150),
  District      VARCHAR(150),
  Regency       VARCHAR(150),
  Province      VARCHAR(150),
  RegionID      UUID REFERENCES Regions(RegionID),
  FarmerGroup   VARCHAR(150),
  FarmArea      NUMERIC(10,2),                   -- hectares
  CropID        UUID REFERENCES Crops(CropID),
  CoffeeType    VARCHAR(100),                    -- kept for backward-compat naming; generic "crop type"
  Variety       VARCHAR(100),
  CreatedAt     TIMESTAMPTZ NOT NULL DEFAULT now(),
  UpdatedAt     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS FarmPlots (
  PlotID              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  FarmerID            UUID NOT NULL REFERENCES Farmers(FarmerID) ON DELETE CASCADE,
  Area                NUMERIC(10,2),
  Latitude            DOUBLE PRECISION,
  Longitude           DOUBLE PRECISION,
  GPSAccuracy         NUMERIC(10,2),
  Elevation           NUMERIC(10,2),
  Variety             VARCHAR(100),
  TreeAge             INT,
  PlantDensity        INT,
  ProductiveTrees     INT,
  NonProductiveTrees  INT,
  CropCondition       VARCHAR(50),
  FloweringPct        NUMERIC(5,2),
  FruitSetPct         NUMERIC(5,2),
  CherryDevelopment   VARCHAR(50),
  PestLevel           VARCHAR(20),
  DiseaseLevel        VARCHAR(20),
  ShadeCondition       VARCHAR(50),
  SoilCondition        VARCHAR(50),
  ErosionCondition      VARCHAR(50),
  WaterCondition        VARCHAR(50),
  HarvestProgress       VARCHAR(50),
  YieldEstimate         NUMERIC(10,2),
  AgronomistComments     TEXT,
  ActivityID            UUID,                    -- set when captured as part of an Activity
  CreatedAt              TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS Suppliers (
  SupplierID      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  SupplierName    VARCHAR(150) NOT NULL,
  ContactPerson   VARCHAR(150),
  Phone           VARCHAR(30),
  Location        VARCHAR(200),
  RegionID        UUID REFERENCES Regions(RegionID),
  CreatedAt       TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ----------------------------------------------------------------------------
-- Weekly reports & central Activities table
-- ----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS WeeklyReports (
  ReportID       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  WeekNumber     INT NOT NULL,
  WeekYear       INT NOT NULL,
  StartDate      DATE NOT NULL,
  EndDate        DATE NOT NULL,
  AgronomistID   UUID NOT NULL REFERENCES Users(UserID),
  RegionID       UUID REFERENCES Regions(RegionID),
  CountryID      UUID REFERENCES Countries(CountryID),
  CropID         UUID REFERENCES Crops(CropID),
  CropYearID     UUID REFERENCES CropYears(CropYearID),
  ProgramID      UUID REFERENCES Programs(ProgramID),
  Status         VARCHAR(30) NOT NULL DEFAULT 'draft',
    -- 'draft' | 'in_progress' | 'submitted' | 'under_review' | 'approved' | 'returned_for_revision'
  ExecutiveSummary   TEXT,
  KeyIssues          TEXT,
  NextWeekPlan       TEXT,
  ManagerComments    TEXT,
  SubmittedDate      TIMESTAMPTZ,
  ApprovedDate       TIMESTAMPTZ,
  ReturnedDate       TIMESTAMPTZ,
  ReviewedBy         UUID REFERENCES Users(UserID),
  EmailStatus        VARCHAR(30),                -- 'not_sent' | 'sent' | 'failed'
  EmailSentAt        TIMESTAMPTZ,
  CreatedAt          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UpdatedAt          TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (AgronomistID, WeekNumber, WeekYear)
);

CREATE TABLE IF NOT EXISTS Activities (
  ActivityID      UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ReportID        UUID REFERENCES WeeklyReports(ReportID) ON DELETE CASCADE,
  AgronomistID    UUID NOT NULL REFERENCES Users(UserID),
  RegionID        UUID REFERENCES Regions(RegionID),
  ActivityType    VARCHAR(30) NOT NULL,
    -- 'farmer_visit' | 'farmer_training' | 'supplier_visit' | 'farm_plot_visit' |
    -- 'internal_meeting' | 'field_inspection' | 'crop_monitoring' |
    -- 'certification_activity' | 'sustainability_activity' | 'other'
  ActivityDate    DATE NOT NULL,
  WeekNumber      INT NOT NULL,
  WeekYear        INT NOT NULL,
  Location        VARCHAR(200),
  Latitude        DOUBLE PRECISION,
  Longitude       DOUBLE PRECISION,
  GPSAccuracy     NUMERIC(10,2),
  GPSCapturedAt   TIMESTAMPTZ,
  Description     TEXT,
  Findings        TEXT,
  Recommendation  TEXT,
  ActionRequired  TEXT,
  ResponsiblePerson VARCHAR(150),
  FollowUpDate    DATE,
  Priority        VARCHAR(10) DEFAULT 'medium',  -- 'low' | 'medium' | 'high' | 'critical'
  Status          VARCHAR(20) NOT NULL DEFAULT 'draft', -- 'draft' | 'completed'
  ClientLocalID   VARCHAR(60),                    -- ID generated offline on-device, for idempotent sync
  CreatedAt       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UpdatedAt       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (AgronomistID, ClientLocalID)
);

CREATE INDEX IF NOT EXISTS idx_activities_report ON Activities(ReportID);
CREATE INDEX IF NOT EXISTS idx_activities_week ON Activities(AgronomistID, WeekNumber, WeekYear);
CREATE INDEX IF NOT EXISTS idx_activities_type ON Activities(ActivityType);
CREATE INDEX IF NOT EXISTS idx_activities_geo ON Activities(Latitude, Longitude);

CREATE TABLE IF NOT EXISTS FarmerVisits (
  VisitID             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ActivityID          UUID NOT NULL REFERENCES Activities(ActivityID) ON DELETE CASCADE,
  FarmerID             UUID REFERENCES Farmers(FarmerID),
  VisitPurpose         VARCHAR(150),
  CropCondition        VARCHAR(50),
  Flowering            VARCHAR(50),
  FruitSet             VARCHAR(50),
  CherryDevelopment    VARCHAR(50),
  HarvestCondition     VARCHAR(50),
  PestObservation      TEXT,
  DiseaseObservation   TEXT,
  Fertilizer           VARCHAR(100),
  Pesticide             VARCHAR(100),
  WeedManagement         VARCHAR(100),
  ShadeManagement        VARCHAR(100),
  SoilCondition           VARCHAR(50),
  WaterCondition          VARCHAR(50),
  FarmMaintenance         VARCHAR(100),
  Comments                TEXT
);

CREATE TABLE IF NOT EXISTS Trainings (
  TrainingID           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ActivityID           UUID NOT NULL REFERENCES Activities(ActivityID) ON DELETE CASCADE,
  Topics               TEXT[],                    -- multi-select, e.g. {'GAP','4C Code of Conduct'}
  Trainer              VARCHAR(150),
  FarmerGroup           VARCHAR(150),
  ParticipantCount      INT DEFAULT 0,
  MaleParticipants      INT DEFAULT 0,
  FemaleParticipants    INT DEFAULT 0,
  KeyDiscussionPoints   TEXT,
  FarmerQuestions       TEXT,
  KeyFindings           TEXT,
  FollowUpActions       TEXT,
  AgronomistComments    TEXT
);

CREATE TABLE IF NOT EXISTS TrainingParticipants (
  ParticipantID   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  TrainingID      UUID NOT NULL REFERENCES Trainings(TrainingID) ON DELETE CASCADE,
  FarmerID        UUID REFERENCES Farmers(FarmerID),
  FarmerName      VARCHAR(150),
  Gender          VARCHAR(10),                    -- 'male' | 'female' | 'other'
  Village         VARCHAR(150),
  Attendance      VARCHAR(20) DEFAULT 'present'    -- 'present' | 'absent'
);

CREATE TABLE IF NOT EXISTS SupplierVisits (
  SupplierVisitID   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ActivityID        UUID NOT NULL REFERENCES Activities(ActivityID) ON DELETE CASCADE,
  SupplierID        UUID REFERENCES Suppliers(SupplierID),
  ContactPerson     VARCHAR(150),
  Purpose           VARCHAR(200),
  ProductDiscussed  VARCHAR(200),
  SupplyCondition   VARCHAR(50),
  Availability      VARCHAR(50),
  PriceInformation  VARCHAR(150),
  QualityObservations TEXT,
  IssuesIdentified    TEXT,
  ActionRequired      TEXT,
  FollowUpDate        DATE,
  AgronomistComments   TEXT
);

-- FarmPlots.ActivityID above links a plot observation captured during a
-- specific Farm/Plot Visit activity (nullable, since a plot's static profile
-- can also be edited independent of a dated visit).
ALTER TABLE FarmPlots
  ADD CONSTRAINT fk_farmplots_activity
  FOREIGN KEY (ActivityID) REFERENCES Activities(ActivityID) ON DELETE SET NULL;

CREATE TABLE IF NOT EXISTS Photos (
  PhotoID       UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ActivityID    UUID REFERENCES Activities(ActivityID) ON DELETE CASCADE,
  Category      VARCHAR(30) NOT NULL DEFAULT 'other',
  FileURL       TEXT NOT NULL,                    -- storage URL (S3/Cloudinary/etc.) or data: URL fallback
  Latitude      DOUBLE PRECISION,
  Longitude     DOUBLE PRECISION,
  DateTime      TIMESTAMPTZ NOT NULL DEFAULT now(),
  Caption       VARCHAR(300),
  AgronomistID  UUID REFERENCES Users(UserID),
  ClientLocalID VARCHAR(60)
);

CREATE INDEX IF NOT EXISTS idx_photos_activity ON Photos(ActivityID);

CREATE TABLE IF NOT EXISTS ActionPlans (
  ActionID          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ReportID          UUID NOT NULL REFERENCES WeeklyReports(ReportID) ON DELETE CASCADE,
  ActivityID        UUID REFERENCES Activities(ActivityID),
  Action            TEXT NOT NULL,
  ResponsiblePerson VARCHAR(150),
  DueDate           DATE,
  Priority          VARCHAR(10) DEFAULT 'medium',
  Status            VARCHAR(20) DEFAULT 'open'      -- 'open' | 'in_progress' | 'done' | 'overdue'
);

CREATE TABLE IF NOT EXISTS ReportComments (
  CommentID   UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ReportID    UUID NOT NULL REFERENCES WeeklyReports(ReportID) ON DELETE CASCADE,
  UserID      UUID NOT NULL REFERENCES Users(UserID),
  Comment     TEXT NOT NULL,
  CreatedAt   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS EmailLog (
  EmailLogID  UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ReportID    UUID REFERENCES WeeklyReports(ReportID) ON DELETE CASCADE,
  ToAddresses TEXT,
  CcAddresses TEXT,
  Subject     VARCHAR(300),
  Status      VARCHAR(20) NOT NULL,               -- 'sent' | 'failed'
  ErrorMessage TEXT,
  SentAt      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS AuditLog (
  AuditID     UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  UserID      UUID REFERENCES Users(UserID),
  Action      VARCHAR(100) NOT NULL,
  Entity      VARCHAR(100),
  EntityID    VARCHAR(100),
  Details     TEXT,
  CreatedAt   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_auditlog_user ON AuditLog(UserID, CreatedAt);
CREATE INDEX IF NOT EXISTS idx_weeklyreports_agronomist ON WeeklyReports(AgronomistID, WeekYear, WeekNumber);
CREATE INDEX IF NOT EXISTS idx_weeklyreports_status ON WeeklyReports(Status);
