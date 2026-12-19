import { BadRequestException } from '@nestjs/common';
import { ParseUuidIdPipe } from '@/common/validation/parse-uuid-id.pipe.js';

describe('ParseUuidIdPipe', () => {
  const pipe = new ParseUuidIdPipe();
  const metadata = { type: 'param', data: 'id' } as const;

  it('returns the canonical lower-case form of a valid id', async () => {
    await expect(
      pipe.transform('0193A5B2-7C3D-7E4F-8A9B-0C1D2E3F4A5B', metadata),
    ).resolves.toBe('0193a5b2-7c3d-7e4f-8a9b-0c1d2e3f4a5b');
  });

  it('rejects a value that is not a uuid', async () => {
    await expect(pipe.transform('not-a-uuid', metadata)).rejects.toBeInstanceOf(
      BadRequestException,
    );
  });
});
