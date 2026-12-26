import type { User } from 'firebase/auth';

export const MAX_PROPERTY_PHOTOS = 6;
export const MAX_INPUT_PHOTO_BYTES = 12 * 1024 * 1024; // 12 MB before compression
export const ALLOWED_PHOTO_TYPES = new Set(['image/jpeg', 'image/jpg', 'image/png', 'image/webp']);
export const UPLOADED_PHOTO_URL_REGEX =
  /^\/api\/uploads\/property-photos\/[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/;

export function isAllowedPhotoUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 400) return false;
  return /^https:\/\/.+/.test(trimmed) || UPLOADED_PHOTO_URL_REGEX.test(trimmed);
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Could not read "${file.name}". Please choose a valid JPG, PNG, or WebP photo.`));
    };
    img.src = objectUrl;
  });
}

async function compressPhotoToDataUrl(file: File, maxDimension = 1280, quality = 0.8): Promise<string> {
  const img = await loadImageFromFile(file);
  const { naturalWidth: origW, naturalHeight: origH } = img;
  if (!origW || !origH) {
    throw new Error(`"${file.name}" has invalid image dimensions.`);
  }

  let targetW = origW;
  let targetH = origH;
  if (origW > maxDimension || origH > maxDimension) {
    const ratio = Math.min(maxDimension / origW, maxDimension / origH);
    targetW = Math.max(1, Math.round(origW * ratio));
    targetH = Math.max(1, Math.round(origH * ratio));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Image compression is not supported in this browser.');
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(img, 0, 0, targetW, targetH);

  let dataUrl = canvas.toDataURL('image/jpeg', quality);
  // If still large (> ~1.8MB encoded), step down quality once more
  if (dataUrl.length > 2_400_000) {
    dataUrl = canvas.toDataURL('image/jpeg', 0.65);
  }
  return dataUrl;
}

export async function uploadPropertyPhoto(user: User, file: File): Promise<string> {
  if (!ALLOWED_PHOTO_TYPES.has(file.type.toLowerCase())) {
    throw new Error(`"${file.name}" is not a supported format. Please upload JPG, PNG, or WebP images.`);
  }
  if (file.size > MAX_INPUT_PHOTO_BYTES) {
    throw new Error(`"${file.name}" is over 12 MB. Please choose a smaller photo.`);
  }

  const dataUrl = await compressPhotoToDataUrl(file);
  const idToken = await user.getIdToken();

  const resp = await fetch('/api/uploads/property-photo', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({ dataUrl }),
  });

  const data = (await resp.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!resp.ok || !data.url) {
    throw new Error(data.error || `Could not upload "${file.name}". Please try again.`);
  }

  return data.url;
}
