import { readPhoto } from '@/lib/photos';

export async function GET(_request, context) {
  const photo = await readPhoto((await context.params).file);
  if (!photo) return new Response('Not found', { status: 404 });
  return new Response(photo.bytes, {
    headers: {
      'Content-Type': photo.type,
      // A file's content never changes: every upload gets a new name.
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
