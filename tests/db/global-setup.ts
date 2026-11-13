import { execSync } from 'node:child_process';
import type { TestProject } from 'vitest/node';

/**
 * Database tests run only against the local Supabase stack. Keys are read from the
 * running stack at start-up; nothing is stored in the repository or in the app bundle.
 */
export default function setup(project: TestProject) {
  let status: Record<string, string>;
  try {
    const raw = execSync('npx supabase status -o json', { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    status = JSON.parse(raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1));
  } catch {
    throw new Error('Local Supabase is not running. Start it with: npm run db:start');
  }
  const url = status.API_URL;
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(url ?? '')) {
    throw new Error(`Refusing to run database tests against a non-local API: ${url}`);
  }

  if (process.env.KASAMBAHAI_SKIP_RESET !== '1') {
    // A fresh database also proves the migrations apply from nothing.
    execSync('npx supabase db reset', { stdio: ['ignore', 'pipe', 'pipe'] });
  }

  project.provide('supabaseUrl', url);
  project.provide('anonKey', status.ANON_KEY);
  project.provide('serviceKey', status.SERVICE_ROLE_KEY);
}

declare module 'vitest' {
  export interface ProvidedContext {
    supabaseUrl: string;
    anonKey: string;
    serviceKey: string;
  }
}
