// Builds the media for a trek story (`npm run media:buran-ghati`) from originals in photos/<slug>/,
// which are gitignored because they run to gigabytes. Writes web-sized, metadata-free files to
// public/treks/<slug>/ and a typed manifest to src/content/trek-stories/<slug>.generated.ts.
//
// Placement: DJI clips use the per-frame GPS embedded in the video, phone media use their own GPS
// when present, and everything else is placed along that day's leg by the time it was taken and
// marked approximate. Requires the devDependencies exiftool-vendored, ffmpeg-static and sharp.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ExifTool } from 'exiftool-vendored';
import ffmpegPath from 'ffmpeg-static';
import sharp from 'sharp';

type LatLonEle = [lat: number, lon: number, ele: number];

interface Leg {
  day: number;
  from: LatLonEle;
  to: LatLonEle;
  /** Rough walking window, IST hours, used to turn a timestamp into a position along the leg. */
  start: number;
  end: number;
}

interface PhotoSource {
  kind: 'photo';
  id: string;
  file: string;
  day: number;
  caption: string;
  /** Fixed approximate position, for days spent around one place. */
  near?: LatLonEle;
}

interface ClipSource {
  kind: 'clip';
  id: string;
  file: string;
  day: number;
  caption: string;
  from: number;
  duration: number;
  /** For phone clips without GPS (e.g. exported or shared copies): a fixed approximate position. */
  near?: LatLonEle;
  /** Capture time, ISO, when the file's own date is wrong (exports carry the export time). */
  takenAt?: string;
}

type Source = PhotoSource | ClipSource;

// Waypoints. Litham and Dhunda come from drone launch points, the pass from the iPhone clip, the
// descent point from the Pixel photo. Dayara, the lake and Munirang are estimates.
const P = {
  janglik: [31.3172, 78.0096, 2865],
  dayara: [31.338, 78.062, 3386],
  litham: [31.36369, 78.10244, 3622],
  lake: [31.372, 78.112, 3990],
  dhunda: [31.37695, 78.13855, 4105],
  pass: [31.3876, 78.1457, 4583],
  descent: [31.398503, 78.148856, 4269],
  munirang: [31.418, 78.158, 3275],
} satisfies Record<string, LatLonEle>;

const LEGS: Leg[] = [
  { day: 2, from: P.janglik, to: P.dayara, start: 8.5, end: 14.25 },
  { day: 3, from: P.dayara, to: P.litham, start: 8.5, end: 13 },
  { day: 6, from: P.descent, to: P.munirang, start: 10.25, end: 15.5 },
];

const SOURCES: Source[] = [
  { kind: 'photo', id: 'into-the-meadows', file: 'PXL_20260614_082213650.jpg', day: 2, caption: 'Out of the firs and onto the Dayara meadows' },
  { kind: 'photo', id: 'dayara-hut', file: 'PXL_20260614_084815585.jpg', day: 2, caption: 'A shepherd hut at Dayara, snow on the ridge behind' },
  { kind: 'photo', id: 'dayara-evening', file: 'PXL_20260614_113817499.jpg', day: 2, caption: 'Evening at Dayara camp as the cloud comes in' },
  { kind: 'photo', id: 'towards-litham', file: 'PXL_20260615_042709496.PORTRAIT.ORIGINAL.jpg', day: 3, caption: 'The grass trail towards Litham and the snow valley' },
  { kind: 'photo', id: 'litham-tents', file: 'PXL_20260615_074915785.jpg', day: 3, caption: 'Tents at Litham, under the walls of the cirque' },
  { kind: 'clip', id: 'litham-from-above', file: 'DJI_20260615152401_0028_D.MP4', day: 3, from: 10, duration: 6, caption: 'Litham from the air: the trail and the camp' },
  { kind: 'clip', id: 'litham-wall', file: 'DJI_20260615152401_0028_D.MP4', day: 3, from: 254, duration: 7, caption: 'The snow-streaked wall above Litham' },
  { kind: 'clip', id: 'litham-river', file: 'DJI_20260615152927_0029_D.MP4', day: 3, from: 60, duration: 7, caption: 'The Pabbar threading through the valley floor' },
  { kind: 'clip', id: 'litham-ridge', file: 'DJI_20260615152927_0029_D.MP4', day: 3, from: 150, duration: 7, caption: 'Trekkers on the ridge path above camp' },
  { kind: 'photo', id: 'lake-cairns', file: 'PXL_20260616_051903036.jpg', day: 4, near: P.lake, caption: 'Cairns at a glacial tarn on the way to Chandranahan' },
  { kind: 'photo', id: 'lake-summit', file: 'IMG_0551.jpg', day: 4, near: P.lake, caption: 'Arms up at the top of the lake climb' },
  { kind: 'clip', id: 'dhunda-waterfall', file: 'DJI_20260617165306_0036_D.MP4', day: 5, from: 25, duration: 7, caption: 'Meltwater falls below Dhunda' },
  { kind: 'clip', id: 'dhunda-valley', file: 'DJI_20260617165306_0036_D.MP4', day: 5, from: 90, duration: 7, caption: 'The whole valley, back towards Litham' },
  { kind: 'clip', id: 'dhunda-camp', file: 'DJI_20260617165306_0036_D.MP4', day: 5, from: 205, duration: 7, caption: 'Dhunda high camp, 4,105 m, the night before the pass' },
  // An exported copy with no GPS, dated at export: placed at the pass and timed like the iPhone
  // pass clip (IMG_0372.MOV, 07:37 IST). The cut starts once a close-up passer-by leaves the frame.
  {
    kind: 'clip',
    id: 'on-the-pass',
    file: 'topofburanghati.MOV',
    day: 6,
    from: 12.5,
    duration: 7,
    near: P.pass,
    takenAt: '2026-06-18T07:37:00+05:30',
    caption: 'The top of Buran Ghati, 4,583 m: the snow chute down to Kinnaur',
  },
  { kind: 'photo', id: 'descent-view', file: 'PXL_20260618_044421225.jpg', day: 6, caption: 'Looking down the Kinnaur side after the snow wall' },
  { kind: 'photo', id: 'birch-steps', file: 'PXL_20260618_091527694.jpg', day: 6, caption: 'Stone steps through birch forest to Munirang' },
];

export interface StoryItemOut {
  id: string;
  kind: 'photo' | 'clip';
  src: string;
  thumb: string;
  poster: string | null;
  width: number;
  height: number;
  takenAt: string;
  day: number;
  lat: number;
  lng: number;
  altM: number;
  location: 'gps' | 'approx';
  capture: 'drone' | 'phone';
  caption: string;
  durationS: number | null;
}

const slug = process.argv[2] ?? 'buran-ghati';
const root = resolve(import.meta.dirname, '..');
const srcDir = join(root, 'photos', slug);
const outDir = join(root, 'public', 'treks', slug);
const manifestPath = join(root, 'src', 'content', 'trek-stories', `${slug}.generated.ts`);
const trackDir = join(srcDir, '.tracks');
const ffmpeg = ffmpegPath as unknown as string;

if (slug !== 'buran-ghati') throw new Error(`No media configuration for ${slug}`);
if (!existsSync(srcDir)) throw new Error(`Put the original media in photos/${slug}/ first`);

rmSync(outDir, { recursive: true, force: true });
mkdirSync(outDir, { recursive: true });
mkdirSync(trackDir, { recursive: true });

const exiftool = new ExifTool({ taskTimeoutMillis: 900_000 });
const round = (n: number, d: number) => Math.round(n * 10 ** d) / 10 ** d;
const IST = 5.5 * 3600_000;

/** Per-frame [i, lat, lon, absAlt, relAlt, pitch, yaw] rows embedded by DJI drones, cached because reading takes minutes. */
async function djiTrack(file: string): Promise<number[][]> {
  const cache = join(trackDir, `${file}.track.json`);
  if (existsSync(cache)) return JSON.parse(readFileSync(cache, 'utf8'));
  console.log(`  reading embedded GPS from ${file} (slow)…`);
  const tags = (await exiftool.read(join(srcDir, file), {
    readArgs: ['-ee3', '-api', 'largefilesupport=1', '-G3', '-n'],
  })) as unknown as Record<string, number | undefined>;
  const rows: number[][] = [];
  for (let i = 1; tags[`Doc${i}:GPSLatitude`] !== undefined; i++) {
    rows.push([i, tags[`Doc${i}:GPSLatitude`]!, tags[`Doc${i}:GPSLongitude`]!, tags[`Doc${i}:AbsoluteAltitude`] ?? 0, tags[`Doc${i}:RelativeAltitude`] ?? 0]);
  }
  writeFileSync(cache, JSON.stringify(rows));
  return rows;
}

/** DJI file names carry the drone clock, which was set 30 minutes behind IST. */
function djiStart(file: string): number {
  const m = /DJI_(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})/.exec(file)!;
  return Date.parse(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}+05:00`);
}

function exifDate(value: unknown): number | null {
  if (!value) return null;
  const v = value as { toMillis?: () => number; toString(): string };
  if (typeof v.toMillis === 'function') return v.toMillis();
  const parsed = Date.parse(String(value));
  return Number.isNaN(parsed) ? null : parsed;
}

function alongLeg(day: number, takenAt: number): LatLonEle {
  const leg = LEGS.find((l) => l.day === day);
  if (!leg) throw new Error(`No leg for day ${day}; give the item a "near" position`);
  const hours = new Date(takenAt + IST).getUTCHours() + new Date(takenAt + IST).getUTCMinutes() / 60;
  const f = Math.min(1, Math.max(0, (hours - leg.start) / (leg.end - leg.start)));
  return [0, 1, 2].map((k) => leg.from[k] + (leg.to[k] - leg.from[k]) * f) as LatLonEle;
}

function run(args: string[]) {
  execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
}

const placed = new Set<string>();
/** Approximate positions that coincide (several photos at one camp) are nudged ~50 m apart so every pin can be tapped. */
function spread(at: LatLonEle): LatLonEle {
  let [lat, lon] = at;
  let n = 0;
  while (placed.has(`${lat.toFixed(4)},${lon.toFixed(4)}`)) {
    n++;
    lat = at[0] + 0.00045 * Math.cos(n * 2.4);
    lon = at[1] + 0.00045 * Math.sin(n * 2.4);
  }
  placed.add(`${lat.toFixed(4)},${lon.toFixed(4)}`);
  return [lat, lon, at[2]];
}

const items: StoryItemOut[] = [];
let bytes = 0;
const size = (p: string) => {
  const s = statSync(p).size;
  bytes += s;
  return s;
};

for (const source of SOURCES) {
  const input = join(srcDir, source.file);
  const tags = (await exiftool.read(input)) as unknown as Record<string, unknown>;
  const gps =
    typeof tags.GPSLatitude === 'number' && typeof tags.GPSLongitude === 'number'
      ? ([tags.GPSLatitude, tags.GPSLongitude, Number(tags.GPSAltitude ?? 0)] as LatLonEle)
      : null;
  const base = `/treks/${slug}/${source.id}`;

  if (source.kind === 'photo') {
    const takenAt = exifDate(tags.DateTimeOriginal ?? tags.CreateDate);
    if (takenAt === null) throw new Error(`${source.file} has no timestamp`);
    // sharp drops EXIF (including GPS) unless asked to keep it; rotate() applies the orientation first.
    const image = sharp(input).rotate();
    const full = await image.clone().resize({ width: 1800, height: 1800, fit: 'inside' }).webp({ quality: 74 }).toFile(join(outDir, `${source.id}.webp`));
    await image.clone().resize({ width: 480, height: 480, fit: 'inside' }).webp({ quality: 66 }).toFile(join(outDir, `${source.id}-thumb.webp`));
    size(join(outDir, `${source.id}.webp`));
    size(join(outDir, `${source.id}-thumb.webp`));
    const at = gps ?? spread(source.near ?? alongLeg(source.day, takenAt));
    items.push({
      id: source.id,
      kind: 'photo',
      src: `${base}.webp`,
      thumb: `${base}-thumb.webp`,
      poster: null,
      width: full.width,
      height: full.height,
      takenAt: new Date(takenAt).toISOString(),
      day: source.day,
      lat: round(at[0], 5),
      lng: round(at[1], 5),
      altM: Math.round(at[2]),
      location: gps ? 'gps' : 'approx',
      capture: 'phone',
      caption: source.caption,
      durationS: null,
    });
    console.log(`photo ${source.id} ${full.width}x${full.height} ${gps ? 'gps' : 'approx'}`);
    continue;
  }

  const isDji = source.file.startsWith('DJI_');
  const mid = source.from + source.duration / 2;
  let at: LatLonEle;
  let takenAt: number;
  if (isDji) {
    const track = await djiTrack(source.file);
    const row = track[Math.min(track.length - 1, Math.round(mid * 29.97))];
    at = [row[1], row[2], row[3]];
    takenAt = djiStart(source.file) + source.from * 1000;
  } else {
    const fixed = gps ?? source.near;
    if (!fixed) throw new Error(`${source.file} has no GPS; give the clip a "near" position`);
    at = fixed;
    const start = source.takenAt ? Date.parse(source.takenAt) : exifDate(tags.CreationDate ?? tags.CreateDate);
    if (start === null) throw new Error(`${source.file} has no timestamp; give the clip a "takenAt"`);
    takenAt = start + (source.takenAt ? 0 : source.from * 1000);
  }

  // iPhone video is 10-bit HLG; tone-map to SDR so it looks right in every browser. DJI clips are SDR.
  const tonemap = !isDji
    ? 'zscale=t=linear:npl=100,format=gbrpf32le,zscale=p=bt709,tonemap=hable:desat=0,zscale=t=bt709:m=bt709:r=tv,'
    : '';
  const scale = "scale='if(gt(iw,ih),min(1280,iw),-2)':'if(gt(iw,ih),-2,min(1280,ih))'";
  const mp4 = join(outDir, `${source.id}.mp4`);
  run([
    '-ss', String(source.from), '-t', String(source.duration), '-i', input,
    '-vf', `${tonemap}${scale},fps=30,format=yuv420p`,
    '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', '28', '-profile:v', 'high',
    '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709',
    '-movflags', '+faststart', '-map_metadata', '-1', mp4,
  ]);
  const posterJpg = join(outDir, `${source.id}-poster.tmp.jpg`);
  run(['-ss', '0.2', '-i', mp4, '-frames:v', '1', '-q:v', '2', posterJpg]);
  const poster = await sharp(posterJpg).webp({ quality: 72 }).toFile(join(outDir, `${source.id}-poster.webp`));
  await sharp(posterJpg).resize({ width: 480, height: 480, fit: 'inside' }).webp({ quality: 66 }).toFile(join(outDir, `${source.id}-thumb.webp`));
  rmSync(posterJpg);
  size(mp4);
  size(join(outDir, `${source.id}-poster.webp`));
  size(join(outDir, `${source.id}-thumb.webp`));
  items.push({
    id: source.id,
    kind: 'clip',
    src: `${base}.mp4`,
    thumb: `${base}-thumb.webp`,
    poster: `${base}-poster.webp`,
    width: poster.width,
    height: poster.height,
    takenAt: new Date(takenAt).toISOString(),
    day: source.day,
    lat: round(at[0], 5),
    lng: round(at[1], 5),
    altM: Math.round(at[2]),
    location: isDji || gps ? 'gps' : 'approx',
    capture: isDji ? 'drone' : 'phone',
    caption: source.caption,
    durationS: source.duration,
  });
  console.log(`clip  ${source.id} ${poster.width}x${poster.height} ${(statSync(mp4).size / 1e6).toFixed(1)} MB`);
}

await exiftool.end();
items.sort((a, b) => a.takenAt.localeCompare(b.takenAt));

writeFileSync(
  manifestPath,
  `// GENERATED by scripts/trek-media.mts. Do not edit; change the script and run \`npm run media:${slug}\`.
import type { StoryItem } from '@/lib/treks/story';

export const items: StoryItem[] = ${JSON.stringify(items, null, 2)};
`,
);
console.log(`\n${items.length} items, ${(bytes / 1e6).toFixed(1)} MB in public/treks/${slug}/`);
