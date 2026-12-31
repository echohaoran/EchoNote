import type { Env } from '../_lib/types';
import { json } from '../_lib/http';
import { getCurrentUser } from '../_lib/auth';

const IMAGE_MAX_BYTES = 8 * 1024 * 1024;
const VIDEO_MAX_BYTES = 50 * 1024 * 1024;

const MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
};

function matchesMagic(contentType: string, bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false;
  if (contentType === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  if (contentType === 'image/png') {
    const sig = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
    return sig.every((v, i) => bytes[i] === v);
  }
  if (contentType === 'image/gif') {
    const head = String.fromCharCode(...bytes.slice(0, 6));
    return head === 'GIF87a' || head === 'GIF89a';
  }
  if (contentType === 'image/webp') {
    const riff = String.fromCharCode(...bytes.slice(0, 4));
    const webp = String.fromCharCode(...bytes.slice(8, 12));
    return riff === 'RIFF' && webp === 'WEBP';
  }
  if (contentType === 'video/mp4') {
    const box = String.fromCharCode(...bytes.slice(4, 8));
    return box === 'ftyp';
  }
  return false;
}

export const onRequestPost: PagesFunction<Env> = async (context) => {
  const { request, env } = context;
  const user = await getCurrentUser(request, env);
  if (!user) return json({ error: '请先使用 GitHub 登录' }, 401);
  if (!env.MEDIA_BUCKET) {
    return json({ error: '对象存储未绑定（MEDIA_BUCKET 不可用），请改用媒体外链 URL' }, 503);
  }

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return json({ error: '请使用 multipart/form-data 上传文件（字段名 file）' }, 400);
  }

  const entry = form.get('file');
  if (!entry || typeof entry === 'string') return json({ error: '缺少上传文件（字段名 file）' }, 400);
  const file = entry as File;
  const contentType = String(file.type || '').toLowerCase().split(';')[0].trim();
  const ext = MIME_EXT[contentType];
  if (!ext) return json({ error: '仅支持 JPG / PNG / WebP / GIF 图片或 MP4 视频' }, 400);

  const isVideo = contentType === 'video/mp4';
  const maxBytes = isVideo ? VIDEO_MAX_BYTES : IMAGE_MAX_BYTES;
  if (file.size <= 0 || file.size > maxBytes) {
    return json({ error: isVideo ? '视频大小需在 1B–50MB 之间' : '图片大小需在 1B–8MB 之间' }, 400);
  }

  const head = new Uint8Array(await file.slice(0, 64).arrayBuffer());
  if (!matchesMagic(contentType, head)) {
    return json({ error: '文件内容与格式不符，仅允许真实图片或 MP4 文件' }, 400);
  }

  const uuid = crypto.randomUUID();
  const key = `echonote/prompts/${user.id}/${uuid}.${ext}`;
  await env.MEDIA_BUCKET.put(key, file, {
    httpMetadata: {
      contentType,
      cacheControl: 'public, max-age=31536000, immutable',
    },
  });

  return json({
    ok: true,
    url: `https://images.echohaoran.top/${key}`,
    key,
    contentType,
    size: file.size,
  }, 201);
};
