import crypto from 'node:crypto';
import { ApiError } from './http.js';
import type { Db } from './db/types.js';

const MAX_BYTES = 3.2 * 1024 * 1024;

function detect(buf: Buffer): string | null {
  if (buf.length > 12 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') return 'image/webp';
  return null;
}

/** Stores a blog image in the database and returns its public URL (/api/img/<id>). */
export async function saveImage(db: Db, dataUrl: string): Promise<string> {
  const m = /^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl || '');
  if (!m) throw new ApiError(400, 'Only JPG, PNG or WEBP images are allowed.');
  const buf = Buffer.from(m[2], 'base64');
  if (buf.length > MAX_BYTES) throw new ApiError(413, 'Image is too large. Please use one under 3 MB.');
  const mime = detect(buf); // do not trust the declared type
  if (!mime) throw new ApiError(400, 'This file is not a valid image.');
  const id = crypto.randomBytes(12).toString('hex');
  await db.saveImage({ _id: id, mime, data: buf, size: buf.length, createdAt: new Date().toISOString() });
  return `/api/img/${id}`;
}
