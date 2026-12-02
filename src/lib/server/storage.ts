import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import {
  S3Client,
  HeadBucketCommand,
  CreateBucketCommand,
  PutObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';

const globalForS3 = globalThis as unknown as {
  s3Client?: S3Client;
};

export function getStorageDriver(): 'local' | 's3' {
  return process.env.STORAGE_DRIVER === 's3' ? 's3' : 'local';
}

function getLocalStorageRoot(): string {
  const dir = process.env.LOCAL_STORAGE_DIR || '.nlams-storage';
  return path.isAbsolute(dir) ? dir : path.join(/*turbopackIgnore: true*/ process.cwd(), dir);
}

function resolveSafeLocalPath(key: string): string {
  const root = path.resolve(getLocalStorageRoot());
  const normalizedKey = key.replace(/^\/+/, '');
  const resolved = path.resolve(root, normalizedKey);
  if (!resolved.startsWith(root + path.sep)) {
    throw new Error(`Unsafe storage key rejected: ${key}`);
  }
  return resolved;
}

export function getS3Bucket(): string {
  return process.env.S3_BUCKET || 'nlams-documents';
}

export function getS3Client(): S3Client {
  if (!globalForS3.s3Client) {
    globalForS3.s3Client = new S3Client({
      endpoint: process.env.S3_ENDPOINT || 'http://localhost:9000',
      region: process.env.S3_REGION || 'ap-south-1',
      forcePathStyle: true,
      credentials: {
        accessKeyId: process.env.S3_ACCESS_KEY || 'nlams_minio',
        secretAccessKey: process.env.S3_SECRET_KEY || 'nlams_minio_secret',
      },
    });
  }
  return globalForS3.s3Client;
}

export async function ensureBucketExists(): Promise<void> {
  if (getStorageDriver() === 'local') {
    await fs.mkdir(getLocalStorageRoot(), { recursive: true });
    return;
  }

  const s3 = getS3Client();
  const bucket = getS3Bucket();
  try {
    await s3.send(new HeadBucketCommand({ Bucket: bucket }));
  } catch (err: unknown) {
    const status = (err as { $metadata?: { httpStatusCode?: number }; name?: string })?.$metadata?.httpStatusCode;
    const name = (err as { name?: string })?.name;
    if (status === 404 || name === 'NotFound' || name === 'NoSuchBucket') {
      await s3.send(new CreateBucketCommand({ Bucket: bucket }));
    } else {
      throw err;
    }
  }
}

export async function uploadBufferToS3(params: {
  key: string;
  body: Buffer;
  contentType: string;
}): Promise<{ key: string; sizeBytes: number; checksumSha256: string }> {
  await ensureBucketExists();
  const checksumSha256 = crypto.createHash('sha256').update(params.body).digest('hex');

  if (getStorageDriver() === 'local') {
    const targetPath = resolveSafeLocalPath(params.key);
    await fs.mkdir(path.dirname(targetPath), { recursive: true });
    await fs.writeFile(targetPath, params.body);
    return {
      key: params.key,
      sizeBytes: params.body.byteLength,
      checksumSha256,
    };
  }

  const s3 = getS3Client();
  const bucket = getS3Bucket();
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: params.key,
      Body: params.body,
      ContentType: params.contentType,
      Metadata: { sha256: checksumSha256 },
    })
  );

  return {
    key: params.key,
    sizeBytes: params.body.byteLength,
    checksumSha256,
  };
}

export async function headS3Object(key: string): Promise<boolean> {
  if (getStorageDriver() === 'local') {
    try {
      await fs.access(resolveSafeLocalPath(key));
      return true;
    } catch {
      return false;
    }
  }

  const s3 = getS3Client();
  const bucket = getS3Bucket();
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    return true;
  } catch {
    return false;
  }
}

export async function getS3ObjectBytes(key: string): Promise<Buffer> {
  if (getStorageDriver() === 'local') {
    return fs.readFile(resolveSafeLocalPath(key));
  }

  const s3 = getS3Client();
  const bucket = getS3Bucket();
  const res = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!res.Body) {
    throw new Error(`Empty response body for S3 key: ${key}`);
  }
  const bytes = await res.Body.transformToByteArray();
  return Buffer.from(bytes);
}
