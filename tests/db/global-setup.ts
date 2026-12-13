import { execFileSync, execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import type { TestProject } from 'vitest/node';

function resetNetwork(projectId: string): string {
  try {
    const raw = execFileSync('docker', [
      'inspect', '--type', 'container', '--format', '{{json .NetworkSettings.Networks}}',
      `supabase_db_${projectId}`, `supabase_kong_${projectId}`,
    ], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const [database, gateway, ...extra] = raw.trim().split(/\r?\n/).map((line) =>
      Object.entries(JSON.parse(line) as Record<string, { NetworkID: string }>),
    );
    if (database?.length === 1 && gateway?.length === 1 && extra.length === 0) {
      const [[name, { NetworkID }]] = database;
      // This name is appended to a shell command so npx also works on Windows.
      if (/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/.test(name) && /^[a-f0-9]{64}$/.test(NetworkID)
        && gateway[0][0] === name && gateway[0][1].NetworkID === NetworkID) return name;
    }
  } catch {
    // Keep Docker output out of the setup error.
  }
  throw new Error('The local Supabase database and gateway must share one Docker network. Follow the local QR setup in docs/OPERATIONS.md.');
}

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
    const projectId = readFileSync('supabase/config.toml', 'utf8').match(/^project_id\s*=\s*"([\w-]+)"/m)?.[1];
    if (!projectId) throw new Error('Missing local project_id in supabase/config.toml');
    const network = resetNetwork(projectId);
    // A fresh database also proves the migrations apply from nothing.
    const networkFlag = network === `supabase_network_${projectId}` ? '' : ` --network-id ${network}`;
    execSync(`npx --no-install supabase db reset${networkFlag}`, { stdio: ['ignore', 'pipe', 'pipe'] });
    if (resetNetwork(projectId) !== network) throw new Error('The local Supabase Docker network changed during reset.');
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
