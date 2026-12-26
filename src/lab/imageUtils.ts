/**
 * Browser image loading and canvas helpers for the on-device Forensics Lab.
 */

function fitDimensions(
  srcWidth: number,
  srcHeight: number,
  maxDim: number,
): { width: number; height: number } {
  if (srcWidth <= 0 || srcHeight <= 0) {
    throw new Error('Image has invalid zero dimensions.');
  }
  const longest = Math.max(srcWidth, srcHeight);
  if (longest <= maxDim) {
    return { width: Math.round(srcWidth), height: Math.round(srcHeight) };
  }
  const scale = maxDim / longest;
  return {
    width: Math.max(1, Math.round(srcWidth * scale)),
    height: Math.max(1, Math.round(srcHeight * scale)),
  };
}

function drawToCanvas(
  drawable: ImageBitmap | HTMLImageElement,
  srcWidth: number,
  srcHeight: number,
  maxDim: number,
): HTMLCanvasElement {
  const { width, height } = fitDimensions(srcWidth, srcHeight, maxDim);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context.');
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(drawable, 0, 0, width, height);
  return canvas;
}

function loadViaImageElement(url: string, setCrossOrigin: boolean): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (setCrossOrigin) {
      img.crossOrigin = 'anonymous';
    }
    img.decoding = 'async';
    img.onload = () => {
      if (img.naturalWidth <= 0 || img.naturalHeight <= 0) {
        reject(new Error('Loaded image has zero dimensions.'));
        return;
      }
      resolve(img);
    };
    img.onerror = () => reject(new Error('Failed to load image source.'));
    img.src = url;
  });
}

/**
 * Loads a File, Blob, or URL/data-URL string into a downscaled HTMLCanvasElement.
 * Uses createImageBitmap for Blob/File sources to honor EXIF orientation, with
 * an HTMLImageElement fallback when unavailable or unsupported.
 */
export async function loadImageToCanvas(
  source: File | Blob | string,
  maxDim = 512,
): Promise<HTMLCanvasElement> {
  if (typeof source === 'string') {
    const isDataUrl = source.startsWith('data:');
    const img = await loadViaImageElement(source, !isDataUrl);
    return drawToCanvas(img, img.naturalWidth, img.naturalHeight, maxDim);
  }

  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(source, {
        imageOrientation: 'from-image',
      });
      try {
        return drawToCanvas(bitmap, bitmap.width, bitmap.height, maxDim);
      } finally {
        bitmap.close();
      }
    } catch {
      try {
        const bitmap = await createImageBitmap(source);
        try {
          return drawToCanvas(bitmap, bitmap.width, bitmap.height, maxDim);
        } finally {
          bitmap.close();
        }
      } catch {
        // Fall through to HTMLImageElement fallback.
      }
    }
  }

  const objectUrl = URL.createObjectURL(source);
  try {
    const img = await loadViaImageElement(objectUrl, false);
    return drawToCanvas(img, img.naturalWidth, img.naturalHeight, maxDim);
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

/**
 * Extracts raw RGBA ImageData from a canvas.
 */
export function canvasToImageData(canvas: HTMLCanvasElement): ImageData {
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not acquire 2D canvas context.');
  }
  return ctx.getImageData(0, 0, canvas.width, canvas.height);
}

/**
 * Renders a downscaled JPEG thumbnail data URL (quality 0.65) for persistence.
 */
export function makeThumbnailDataUrl(canvas: HTMLCanvasElement, maxDim = 180): string {
  const { width, height } = fitDimensions(canvas.width, canvas.height, maxDim);
  const thumb = document.createElement('canvas');
  thumb.width = width;
  thumb.height = height;
  const ctx = thumb.getContext('2d');
  if (!ctx) {
    return canvas.toDataURL('image/jpeg', 0.65);
  }
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, 0, 0, width, height);
  return thumb.toDataURL('image/jpeg', 0.65);
}
