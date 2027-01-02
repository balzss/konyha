-- The features a user put in the mobile bottom bar, as a JSON array of feature keys. Null means
-- they haven't chosen, and the default applies.
ALTER TABLE users ADD COLUMN bottom_nav TEXT;
