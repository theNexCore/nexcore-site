import 'server-only';
import { randomBytes } from 'node:crypto';
import { sql } from './db';

/** Goes by what the file actually is, not what it says it is. */
function typeOf(b: Buffer): string | null {
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return 'image/png';
  if (b.subarray(0, 4).toString('latin1') === 'RIFF' && b.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

/** Saves a picture and returns its address, or null when it isn't a picture we can show. */
export async function saveImage(bytes: Buffer): Promise<string | null> {
  const type = typeOf(bytes);
  if (!type || bytes.length > 8_000_000) return null;
  const id = randomBytes(12).toString('hex');
  await sql`INSERT INTO media (id, type, bytes) VALUES (${id}, ${type}, ${bytes})`;
  return `/media/${id}`;
}
