// Database tasks against the Supabase project in SUPABASE_DB_URL.
// Usage: node --env-file=.env.local scripts/db.mts <migrate|catalog|seed|advisors|types|query "<sql>">
// A SUPABASE_DB_URL already set in the shell wins over .env.local, e.g. to target production.
import { spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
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
    console.error('Usage: scripts/db.mts <migrate|catalog|seed|advisors|types|query>');
    process.exit(1);
}
