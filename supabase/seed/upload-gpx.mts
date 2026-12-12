// Uploads the sample GPX files as the seeded verified trekker. This goes through the same
// storage policies a real user hits, so it doubles as a check that they work.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient } from '@supabase/supabase-js';
import { seedId } from './lib.mts';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const password = process.env.SEED_USER_PASSWORD;
if (!url || !key || !password) {
  console.error('NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and SEED_USER_PASSWORD are required.');
  process.exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false } });
const { data, error } = await supabase.auth.signInWithPassword({
  email: 'verified@trekkerz.test',
  password,
});
if (error || !data.user) {
  console.error('Could not sign in as the seeded verified trekker:', error?.message);
  process.exit(1);
}
if (data.user.id !== seedId('user:verified')) {
  console.error('Signed-in user id does not match the seeded id; re-run the seed.');
  process.exit(1);
}

const dir = resolve(import.meta.dirname, 'gpx');
const files = readdirSync(dir).filter((f) => f.endsWith('.gpx'));
for (const file of files) {
  const { error: uploadError } = await supabase.storage
    .from('gpx')
    .upload(`${data.user.id}/${file}`, readFileSync(resolve(dir, file)), {
      contentType: 'application/gpx+xml',
      upsert: true,
    });
  if (uploadError) {
    console.error(`Upload failed for ${file}:`, uploadError.message);
    process.exit(1);
  }
}
await supabase.auth.signOut();
console.log(`Uploaded ${files.length} GPX files to the gpx bucket.`);
