/* =========================================================================
   Settings.

   Live group progress: everyone in a study group sees everyone's progress, on
   any device. It uses a small free Supabase database, here the same project as
   SQL Mastery (the names there start with sqlm_, here with pydsa_, so the two
   never touch each other). Run supabase/schema.sql once in its SQL editor.

   The URL and the publishable key (sb_publishable_…) are meant to be public:
   the database only allows the functions in schema.sql. Never put the secret /
   service_role key here.

   Until the SQL has been run, or if both are empty, the Group page still
   works: people share their progress with a link or code instead.
   ========================================================================= */
window.PYDSA_CONFIG = {
  supabaseUrl: "https://pacvdtkdocgmhwlsbood.supabase.co",
  supabaseAnonKey: "sb_publishable_OBzAIFbpQ7ZvMP4AfFgJ3w_0udKZpv3",   // publishable key: safe to be public
  defaultGroup: "dsa-squad",   // group new visitors join automatically (they can change it on the Group page)
};
