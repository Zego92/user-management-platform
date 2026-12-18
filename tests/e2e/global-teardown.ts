import { compose } from './stack.ts';

export default function globalTeardown(): void {
  if (process.env['E2E_KEEP_STACK'] === 'true') return;
  compose('down', '--volumes', '--remove-orphans');
}
