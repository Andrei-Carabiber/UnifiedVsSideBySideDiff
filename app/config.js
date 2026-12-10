// Settings for the experiment app.
const CONFIG = {
  // Supabase project. Leave both empty to run without a server: answers are
  // then only kept in the browser and downloaded as a CSV at the end.
  // The key is the public "anon" key; it is safe to publish because the
  // database only allows inserting rows (see supabase/schema.sql).
  SUPABASE_URL: "https://vcipaxhwzphcahcaymkb.supabase.co",
  SUPABASE_KEY: "sb_publishable_9fhGC_fAqAntSVZYfsurYg_2B4BEJSU",

  // Shown on the welcome page, e.g. an email address. Optional.
  CONTACT: "",

  // The diff is 1100px wide; narrower windows are not allowed to start.
  MIN_WIDTH: 1140,

  // Stored with every session, so data from different versions of the
  // materials can be told apart.
  APP_VERSION: "1.0",
};
