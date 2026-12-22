import { dbReady, sql } from '@/lib/staff/db';

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!/^[a-f0-9]{24}$/.test(id) || !dbReady()) return new Response('Not found', { status: 404 });
  const [m] = await sql<{ type: string; bytes: Buffer }>`SELECT type, bytes FROM media WHERE id = ${id}`;
  if (!m) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(m.bytes), {
    headers: { 'Content-Type': m.type, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff' },
  });
}
