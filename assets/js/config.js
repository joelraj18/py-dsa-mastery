/* =========================================================================
   Optional settings.

   Live group progress (everyone in a study group sees everyone's progress,
   on any device) needs a small free database. Create a Supabase project (or
   use one you already have), run supabase/schema.sql in its SQL editor, and
   put the project URL and the publishable key (sb_publishable_…) below. Both
   are meant to be public: the database only allows the functions in
   schema.sql. Never put the secret / service_role key here.

   Until the SQL has been run, or if both are empty, the Group page still
   works: people share their progress with a link or code instead.
   ========================================================================= */
window.PYDSA_CONFIG = {
  supabaseUrl: "",
  supabaseAnonKey: "",         // publishable key: safe to be public
  defaultGroup: "dsa-squad",   // group new visitors join automatically (they can change it on the Group page)
};
