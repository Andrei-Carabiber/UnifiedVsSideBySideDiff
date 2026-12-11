// Settings for the experiment app.
const CONFIG = {
  // Supabase project where every answer is stored. The key is the public
  // "anon" key; it is safe to publish because the database only allows
  // inserting rows (see supabase/schema.sql).
  SUPABASE_URL: "https://vcipaxhwzphcahcaymkb.supabase.co",
  SUPABASE_KEY: "sb_publishable_9fhGC_fAqAntSVZYfsurYg_2B4BEJSU",

  // The diff is 1100px wide; narrower windows are not allowed to start.
  MIN_WIDTH: 1140,

  // Stored with every session, so data from different versions of the
  // materials can be told apart.
  APP_VERSION: "1.1",
};
