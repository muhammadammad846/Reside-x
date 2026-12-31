// Creates .env.local for running ResideX on this computer. Never overwrites an existing file.
import { existsSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

if (existsSync('.env.local')) {
  console.log('.env.local already exists, leaving it as it is.');
} else {
  writeFileSync(
    '.env.local',
    [
      '# Private settings for this computer. Do not share or commit this file.',
      `JWT_SECRET=${randomBytes(48).toString('hex')}`,
      '# Sample accounts and listings. Set to false on a real website.',
      'SEED_DEMO_DATA=true',
      '',
    ].join('\n'),
    { mode: 0o600 }
  );
  console.log('Created .env.local with a new random secret.');
}
