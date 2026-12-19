// Database tasks against the Supabase project in SUPABASE_DB_URL.
// Usage: node --env-file=.env.local scripts/db.mts <migrate|catalog|seed|trek|backup|advisors|types|query "<sql>">
// `npm run db:<task>` targets the development project in .env.local. `npm run db:prod -- <task>`
// reads .env.prod.local instead (owner only; Next.js never loads that file). A SUPABASE_DB_URL
// already set in the shell wins over both files.
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';

const root = resolve(import.meta.dirname, '..');
// The CLI's JavaScript entry point, run with this Node. The .bin shim is a .cmd file on Windows,
// which spawnSync cannot start without a shell.
const cli = resolve(root, 'node_modules/supabase/dist/supabase.js');
const dbUrl = process.env.SUPABASE_DB_URL;

if (!dbUrl) {
  console.error('SUPABASE_DB_URL is not set. Copy .env.example to .env.local and fill it in.');
  process.exit(1);
}

function supabase(args: string[], capture = false): string {
  const result = spawnSync(process.execPath, [cli, ...args, `--remote=${dbUrl}`], {
    cwd: root,
    stdio: capture ? ['inherit', 'pipe', 'inherit'] : 'inherit',
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
  return result.stdout ?? '';
}

function queryRows(sql: string): Array<Record<string, unknown>> {
  const out = supabase(['db', 'query', '--yes', '--output-format', 'json', sql], true);
  // CLI 3.x prints a bare array of rows; older versions wrapped it as { rows }.
  const parsed = JSON.parse(out.slice(out.search(/[[{]/)));
  return (Array.isArray(parsed) ? parsed : parsed.rows) as Array<Record<string, unknown>>;
}

function fail(message: string): never {
  console.error(message);
  process.exit(1);
}

function node(script: string) {
  const result = spawnSync(process.execPath, [script], { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
}

const task = process.argv[2];

switch (task) {
  case 'migrate':
    supabase(['db', 'push', '--yes']);
    break;
  case 'catalog':
    node('supabase/seed/build-catalog.mts');
    supabase(['db', 'query', '--yes', '--file', 'supabase/catalog.sql']);
    break;
  case 'seed': {
    const marker = supabase(
      ['db', 'query', '--yes', '--output-format', 'json', "select exists (select 1 from private.app_settings where key = 'environment' and value = '\"production\"'::jsonb) as production"],
      true,
    );
    if (/"production":\s*true/.test(marker)) {
      console.error('Refusing to seed: this database is marked as production. Point SUPABASE_DB_URL at a development project.');
      process.exit(1);
    }
    node('supabase/seed/build-seed.mts');
    supabase(['db', 'query', '--yes', '--file', 'supabase/seed.sql']);
    node('supabase/seed/upload-files.mts');
    break;
  }
  case 'trek': {
    const { values, positionals } = parseArgs({
      args: process.argv.slice(3),
      allowPositionals: true,
      options: { as: { type: 'string' }, gpx: { type: 'string' } },
    });
    const [slug] = positionals;
    if (!slug || !values.as) fail('Usage: scripts/db.mts trek <slug> --as <account email> [--gpx <file>]');
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!url || !secret) fail('NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SECRET_KEY are required to upload the GPX file.');

    // The import reuses the app's GPX parser, which imports through the @/ alias. Map it to src/,
    // let extensionless imports find their .ts file, and load src/ files as TypeScript modules.
    const src = pathToFileURL(resolve(root, 'src')).href;
    registerHooks({
      resolve(specifier, context, next) {
        const spec = specifier.startsWith('@/') ? pathToFileURL(resolve(root, 'src', specifier.slice(2))).href : specifier;
        const asModule = (result: ReturnType<typeof next>) =>
          result.url.startsWith(src) && result.url.endsWith('.ts') ? { ...result, format: 'module-typescript' } : result;
        try {
          return asModule(next(spec, context));
        } catch (error) {
          for (const ext of ['.ts', '.tsx', '/index.ts']) {
            try {
              return asModule(next(spec + ext, context));
            } catch {}
          }
          throw error;
        }
      },
    });
    const { blockReason, findTrek, gpxStoragePath, importIds, importSql, preflightSql, readGpx } = await import(
      '../supabase/seed/trek-import.mts'
    );
    const { createClient } = await import('@supabase/supabase-js');

    let trek;
    let xml;
    let geojson;
    try {
      trek = findTrek(slug);
      xml = readFileSync(values.gpx ?? resolve(root, 'supabase/seed/gpx', `${slug}.gpx`), 'utf8');
      geojson = readGpx(xml, trek);
    } catch (error) {
      fail(error instanceof Error ? error.message : String(error));
    }

    const [account] = queryRows(preflightSql(slug, values.as));
    if (!account) fail(`No account with a profile for ${values.as}. Sign in to the app once with that email first.`);
    const userId = String(account.user_id);
    const blocked = blockReason(account.existing as Parameters<typeof blockReason>[0], slug, userId);
    if (blocked) fail(blocked);

    const storagePath = gpxStoragePath(userId, slug);
    const { error } = await createClient(url, secret, { auth: { persistSession: false } })
      .storage.from('gpx')
      .upload(storagePath, xml, { contentType: 'application/gpx+xml', upsert: true });
    if (error) fail(`GPX upload to gpx/${storagePath} failed: ${error.message}`);

    const sqlFile = resolve(mkdtempSync(resolve(tmpdir(), 'trekkerz-')), 'trek.sql');
    writeFileSync(sqlFile, importSql(trek, userId, geojson));
    supabase(['db', 'query', '--yes', '--file', sqlFile]);
    rmSync(resolve(sqlFile, '..'), { recursive: true, force: true });
    console.log(
      `Imported ${trek.name} as a draft owned by ${values.as}, with its GPX track. A moderator other than ` +
        `that account publishes it at /admin/drafts/${importIds(slug).trek}.`,
    );
    break;
  }
  case 'backup': {
    // A JSON snapshot of every table (the schema is in supabase/migrations), plus the list of
    // stored files. It contains personal data, so it is written outside the repository and
    // readable only by you. Supabase Pro adds daily backups with point-in-time recovery.
    const query = queryRows;
    const stamp = `${new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-')}-utc`;
    const dir = resolve(homedir(), 'trekkerz-backups', stamp);
    mkdirSync(dir, { recursive: true, mode: 0o700 });
    const tables = query(
      "select table_schema || '.' || table_name as t from information_schema.tables where table_type = 'BASE TABLE' and table_schema in ('public', 'private') order by 1",
    ).map((row) => String(row.t));
    const extra: Record<string, string> = {
      'auth.users': 'select id, email, created_at, last_sign_in_at, raw_user_meta_data from auth.users',
      'storage.objects': 'select bucket_id, name, owner, created_at, metadata from storage.objects',
    };
    let total = 0;
    for (const [name, sql] of [...tables.map((t) => [t, `select * from ${t}`]), ...Object.entries(extra)]) {
      const rows = query(`select coalesce(json_agg(x), '[]'::json) as data from (${sql}) x`)[0].data as unknown[];
      const file = resolve(dir, `${name}.json`);
      writeFileSync(file, JSON.stringify(rows, null, 1));
      chmodSync(file, 0o600);
      total += rows.length;
    }
    console.log(`Backed up ${tables.length + Object.keys(extra).length} tables (${total} rows) to ${dir}`);
    break;
  }
  case 'advisors':
    supabase(['db', 'advisors', '--type', 'all', '--level', 'warn']);
    break;
  case 'types': {
    const types = supabase(['gen', 'types', '--lang', 'typescript', '--schema', 'public'], true);
    writeFileSync(resolve(root, 'src/lib/supabase/database.types.ts'), types);
    console.log('Wrote src/lib/supabase/database.types.ts');
    break;
  }
  case 'query': {
    const sql = process.argv[3];
    if (!sql) {
      console.error('Usage: scripts/db.mts query "<single SQL statement>"');
      process.exit(1);
    }
    supabase(['db', 'query', '--yes', sql]);
    break;
  }
  default:
    console.error('Usage: scripts/db.mts <migrate|catalog|seed|trek|backup|advisors|types|query>');
    process.exit(1);
}
