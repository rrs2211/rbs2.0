// api/lib/r2.js — Cloudflare R2 through its S3-compatible API, signed with aws4fetch.
// (Was AWS SDK v3 on Vercel; aws4fetch is tiny and runs natively on Cloudflare Workers.)

import { AwsClient } from 'aws4fetch';

function getR2() {
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;
  const accessKey = process.env.R2_ACCESS_KEY_ID;
  const secretKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKey || !secretKey) {
    throw new Error(
      `Missing R2 credentials. In Cloudflare (Workers & Pages > rbs2-0 > Settings > Variables and secrets) set CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY. Got: accountId=${!!accountId} accessKey=${!!accessKey} secretKey=${!!secretKey}`
    );
  }
  return {
    client: new AwsClient({ accessKeyId: accessKey, secretAccessKey: secretKey, service: 's3', region: 'auto' }),
    base: `https://${accountId}.r2.cloudflarestorage.com`,
  };
}

const getBucket = () => process.env.R2_BUCKET_NAME || 'taxtalk-documents';

function objectUrl(base, key, expiresInSeconds) {
  const path = key.split('/').map(encodeURIComponent).join('/');
  const url = new URL(`${base}/${getBucket()}/${path}`);
  if (expiresInSeconds) url.searchParams.set('X-Amz-Expires', String(expiresInSeconds));
  return url.toString();
}

async function presign(method, key, expiresInSeconds, headers) {
  const { client, base } = getR2();
  const signed = await client.sign(new Request(objectUrl(base, key, expiresInSeconds), { method, headers }), {
    aws: { signQuery: true },
  });
  return signed.url;
}

// ── Presigned PUT URL — for direct browser upload ─────────────────────────────
// Content-Type is not signed, same as the AWS SDK default, so the browser may send its own.
export async function getPresignedUploadUrl(key, contentType, expiresInSeconds = 300) {
  return presign('PUT', key, expiresInSeconds);
}

// ── Presigned GET URL — for reading a stored file ─────────────────────────────
export async function getPresignedUrl(key, expiresInSeconds = 300) {
  return presign('GET', key, expiresInSeconds);
}

// ── Check object exists — returns true/false, never throws on 404 ─────────────
export async function objectExists(key) {
  const { client, base } = getR2();
  const res = await client.fetch(objectUrl(base, key), { method: 'HEAD' });
  if (res.ok) return true;
  if (res.status === 404) return false;
  throw new Error(`R2 HeadObject failed (status ${res.status}). Check the R2 credentials in the worker settings.`);
}

// ── Delete ────────────────────────────────────────────────────────────────────
export async function deleteFromR2(key) {
  const { client, base } = getR2();
  const res = await client.fetch(objectUrl(base, key), { method: 'DELETE' });
  if (!res.ok && res.status !== 404) throw new Error(`R2 delete failed (status ${res.status})`);
}

// ── Build the object key for a document ──────────────────────────────────────
export function buildDocKey(userId, returnId, docType, originalName) {
  const ext        = (originalName.split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '');
  const safeUser   = userId.replace(/[^a-zA-Z0-9-]/g, '');
  const safeReturn = returnId.replace(/[^a-zA-Z0-9-]/g, '');
  const safeType   = docType.replace(/[^a-zA-Z0-9_]/g, '');
  return `tax-documents/${safeUser}/${safeReturn}/${safeType}_${Date.now()}.${ext}`;
}
