import { execFileSync } from 'node:child_process';
import { COMPOSE_PROJECT, REPO_ROOT, STACK_ENV } from './env.ts';

export function compose(...args: string[]): void {
  execFileSync(
    'docker',
    ['compose', '--project-name', COMPOSE_PROJECT, ...args],
    {
      cwd: REPO_ROOT,
      env: { ...process.env, ...STACK_ENV },
      stdio: 'inherit',
    },
  );
}
