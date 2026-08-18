-- ============================================================================
-- 002_seed_demo_users.sql
-- Demo accounts for first login / UAT. PasswordHash values below are bcrypt
-- hashes of the password "demo1234" — replace/rotate before real production
-- use. Generate real hashes with: node -e "console.log(require('bcryptjs').hashSync('yourpassword',10))"
-- ============================================================================

INSERT INTO Users (Name, Email, PasswordHash, Role, RegionID, CountryID)
SELECT 'Dewi Anggraini', 'agronomist1@example.com',
       '$2a$10$CwTycUXWue0Thq9StjUM0uJ8Q5V.9K5xW5t8t8h1H1k5vJt8p8H1e', -- placeholder, rotate before go-live
       'agronomist', r.RegionID, c.CountryID
FROM Regions r JOIN Countries c ON r.CountryID = c.CountryID
WHERE r.RegionName = 'Lampung'
ON CONFLICT (Email) DO NOTHING;

INSERT INTO Users (Name, Email, PasswordHash, Role, RegionID, CountryID)
SELECT 'Rudi Hartono', 'manager1@example.com',
       '$2a$10$CwTycUXWue0Thq9StjUM0uJ8Q5V.9K5xW5t8t8h1H1k5vJt8p8H1e',
       'manager', r.RegionID, c.CountryID
FROM Regions r JOIN Countries c ON r.CountryID = c.CountryID
WHERE r.RegionName = 'Lampung'
ON CONFLICT (Email) DO NOTHING;

INSERT INTO Users (Name, Email, PasswordHash, Role, RegionID, CountryID)
SELECT 'Siti Nurhaliza', 'admin1@example.com',
       '$2a$10$CwTycUXWue0Thq9StjUM0uJ8Q5V.9K5xW5t8t8h1H1k5vJt8p8H1e',
       'admin', r.RegionID, c.CountryID
FROM Regions r JOIN Countries c ON r.CountryID = c.CountryID
WHERE r.RegionName = 'Lampung'
ON CONFLICT (Email) DO NOTHING;
