import { plainToInstance } from 'class-transformer';
import { NormalizeEmail, Trim } from '@/common/validation/transforms.js';

class Sample {
  @Trim()
  name: unknown;

  @NormalizeEmail()
  email: unknown;
}

describe('validation transforms', () => {
  it('trims names and normalizes emails', () => {
    const sample = plainToInstance(Sample, {
      name: '  Ada  ',
      email: '  Ada@Example.COM ',
    });

    expect(sample).toMatchObject({ name: 'Ada', email: 'ada@example.com' });
  });

  it('leaves non-string values for the validators to reject', () => {
    const sample = plainToInstance(Sample, { name: 42, email: null });

    expect(sample).toMatchObject({ name: 42, email: null });
  });
});
