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

/**
 * Loads a centre crop (default 768x768) for fine-detail measurements such as sensor
 * noise. The image is first scaled so its long edge is at most `workDim` pixels
 * (never upscaled), so grain is measured at close to native resolution instead of
 * being averaged away by the 512px analysis downscale. Returns null if the source
 * cannot be decoded.
 */
export async function loadCenterCropImageData(
  source: Blob,
  size = 768,
  workDim = 1600,
): Promise<ImageData | null> {
  if (typeof createImageBitmap !== 'function') return null;
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(source, { imageOrientation: 'from-image' });
  } catch {
    try {
      bitmap = await createImageBitmap(source);
    } catch {
      return null;
    }
  }
  try {
    const scale = Math.min(1, workDim / Math.max(bitmap.width, bitmap.height));
    const sw = bitmap.width * scale;
    const sh = bitmap.height * scale;
    const crop = Math.max(16, Math.floor(Math.min(size, sw, sh)));
    const canvas = document.createElement('canvas');
    canvas.width = crop;
    canvas.height = crop;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    // Source rectangle (in bitmap pixels) that maps to the crop at `scale`.
    const srcSize = crop / scale;
    const sx = (bitmap.width - srcSize) / 2;
    const sy = (bitmap.height - srcSize) / 2;
    ctx.drawImage(bitmap, sx, sy, srcSize, srcSize, 0, 0, crop, crop);
    return ctx.getImageData(0, 0, crop, crop);
  } finally {
    bitmap.close();
  }
}

/**
 * Reads EXIF FocalLengthIn35mmFilm (tag 0xA405) from a JPEG. Pixel phones write it
 * for every lens (ultrawide ≈ 12–16mm, main ≈ 24–25mm, 5x ≈ 110mm+). Returns null
 * for non-JPEGs, stripped metadata, or anything unexpected.
 */
export async function readFocal35(source: Blob): Promise<number | null> {
  try {
    const buf = await source.slice(0, 256 * 1024).arrayBuffer();
    const view = new DataView(buf);
    if (view.byteLength < 4 || view.getUint16(0) !== 0xffd8) return null;
    let offset = 2;
    while (offset + 4 <= view.byteLength) {
      const marker = view.getUint16(offset);
      const segLen = view.getUint16(offset + 2);
      if ((marker & 0xff00) !== 0xff00 || segLen < 2) return null;
      if (marker === 0xffe1 && offset + 10 <= view.byteLength && view.getUint32(offset + 4) === 0x45786966) {
        return parseExifFocal35(view, offset + 10);
      }
      if (marker === 0xffda) return null; // start of scan: no EXIF before image data
      offset += 2 + segLen;
    }
    return null;
  } catch {
    return null;
  }
}

function parseExifFocal35(view: DataView, tiff: number): number | null {
  const order = view.getUint16(tiff);
  const le = order === 0x4949;
  if (!le && order !== 0x4d4d) return null;
  const u16 = (o: number) => view.getUint16(o, le);
  const u32 = (o: number) => view.getUint32(o, le);
  const findTag = (ifd: number, tag: number): number | null => {
    if (ifd + 2 > view.byteLength) return null;
    const count = u16(ifd);
    for (let i = 0; i < count; i++) {
      const entry = ifd + 2 + i * 12;
      if (entry + 12 > view.byteLength) return null;
      if (u16(entry) === tag) return entry;
    }
    return null;
  };
  const ifd0 = tiff + u32(tiff + 4);
  const exifPtr = findTag(ifd0, 0x8769);
  if (exifPtr === null) return null;
  const exifIfd = tiff + u32(exifPtr + 8);
  const focal = findTag(exifIfd, 0xa405);
  if (focal === null) return null;
  const type = u16(focal + 2);
  const value = type === 3 ? u16(focal + 8) : type === 4 ? u32(focal + 8) : 0;
  return value > 0 && value < 2000 ? value : null;
}
