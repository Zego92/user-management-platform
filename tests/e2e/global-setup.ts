import { compose } from './stack.ts';

export default function globalSetup(): void {
  compose('down', '--volumes', '--remove-orphans');
  compose('up', '--build', '--detach', '--wait', 'web');
}
