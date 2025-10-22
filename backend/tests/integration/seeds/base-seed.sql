-- backend/tests/integration/seeds/base-seed.sql
-- Ensure default lookup data exists for integration scenarios

INSERT INTO role (name)
VALUES ('Integration Default Role')
ON CONFLICT (name) DO NOTHING;

INSERT INTO department (name)
VALUES ('Integration Default Department')
ON CONFLICT (name) DO NOTHING;
