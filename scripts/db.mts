// Database tasks against the Supabase project in SUPABASE_DB_URL.
// Usage: node --env-file=.env.local scripts/db.mts <migrate|catalog|seed|backup|advisors|types|query "<sql>">
// `npm run db:<task>` targets the development project in .env.local. `npm run db:prod -- <task>`
// reads .env.prod.local instead (owner only; Next.js never loads that file). A SUPABASE_DB_URL
// already set in the shell wins over both files.
import { spawnSync } from 'node:child_process';
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const cli = resolve(root, 'node_modules/.bin/supabase');
const dbUrl = process.env.SUPABASE_DB_URL;

if (!dbUrl) {
  console.error('SUPABASE_DB_URL is not set. Copy .env.example to .env.local and fill it in.');
  process.exit(1);
}

function supabase(args: string[], capture = false): string {
  const result = spawnSync(cli, [...args, `--remote=${dbUrl}`], {
    cwd: root,
    stdio: capture ? ['inherit', 'pipe', 'inherit'] : 'inherit',
    encoding: 'utf8',
  });
  if (result.status !== 0) {
    process.exit(result.status ?? 1);
  }
  return result.stdout ?? '';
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
  case 'backup': {
    // A JSON snapshot of every table (the schema is in supabase/migrations), plus the list of
    // stored files. It contains personal data, so it is written outside the repository and
    // readable only by you. Supabase Pro adds daily backups with point-in-time recovery.
    const query = (sql: string) => {
      const out = supabase(['db', 'query', '--yes', '--output-format', 'json', sql], true);
      return JSON.parse(out.slice(out.indexOf('{'))).rows as Array<Record<string, unknown>>;
    };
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
    console.error('Usage: scripts/db.mts <migrate|catalog|seed|backup|advisors|types|query>');
    process.exit(1);
}
