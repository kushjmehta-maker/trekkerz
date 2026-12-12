// Uploads seed files as their owners: the sample GPX tracks (verified trekker) and the evidence
// behind pending trek logs. This goes through the same storage policies a real user hits, so
// it doubles as a check that they work.
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { trekLogs } from './data/catalog.mts';
import { seedId } from './lib.mts';

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const password = process.env.SEED_USER_PASSWORD;
if (!url || !key || !password) {
  console.error('NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY and SEED_USER_PASSWORD are required.');
  process.exit(1);
}

async function signIn(user: string): Promise<{ client: SupabaseClient; id: string }> {
  const client = createClient(url!, key!, { auth: { persistSession: false } });
  const { data, error } = await client.auth.signInWithPassword({ email: `${user}@trekkerz.test`, password: password! });
  if (error || !data.user) {
    console.error(`Could not sign in as the seeded ${user} user:`, error?.message);
    process.exit(1);
  }
  if (data.user.id !== seedId(`user:${user}`)) {
    console.error('Signed-in user id does not match the seeded id; re-run the seed.');
    process.exit(1);
  }
  return { client, id: data.user.id };
}

async function upload(client: SupabaseClient, bucket: string, path: string, body: Uint8Array, contentType: string) {
  const { error } = await client.storage.from(bucket).upload(path, body, { contentType, upsert: true });
  if (error) {
    console.error(`Upload to ${bucket}/${path} failed:`, error.message);
    process.exit(1);
  }
}

/** A one-page placeholder certificate so moderators have something to open. */
async function samplePdf(title: string, lines: string[]): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595, 420]);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  page.drawText(title, { x: 48, y: 340, size: 20, font: bold });
  lines.forEach((line, i) => page.drawText(line, { x: 48, y: 300 - i * 22, size: 12, font: regular }));
  return pdf.save();
}

const gpxDir = resolve(import.meta.dirname, 'gpx');
const gpxFiles = readdirSync(gpxDir).filter((f) => f.endsWith('.gpx'));
const verified = await signIn('verified');
for (const file of gpxFiles) {
  await upload(verified.client, 'gpx', `${verified.id}/${file}`, readFileSync(resolve(gpxDir, file)), 'application/gpx+xml');
}
await verified.client.auth.signOut();

let evidenceCount = 0;
for (const log of trekLogs.filter((l) => l.evidenceFile)) {
  const owner = await signIn(log.user);
  const body = await samplePdf('Trek completion certificate (sample)', [
    `Trek: ${log.trek}`,
    `Dates: ${log.start} to ${log.end}`,
    'Issued by: Sample trekking company',
    'Seed data for development. Not a real certificate.',
  ]);
  await upload(owner.client, 'evidence', `${owner.id}/${log.evidenceFile}`, body, 'application/pdf');
  await owner.client.auth.signOut();
  evidenceCount++;
}

console.log(`Uploaded ${gpxFiles.length} GPX files and ${evidenceCount} evidence files.`);
