import { getJwtSecret } from '@/lib/config';

// A missing secret stops the server before anyone can sign in.
try {
  getJwtSecret();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
