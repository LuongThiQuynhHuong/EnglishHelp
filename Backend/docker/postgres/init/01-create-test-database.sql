-- Separate database for integration tests, so test runs (which truncate tables) never touch
-- development data. Runs only when the Docker volume is first initialized.
CREATE DATABASE englishhelper_test OWNER englishhelper;
