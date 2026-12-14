export interface CompressedImageResult {
  dataUrl: string;
  originalBytes: number;
  compressedBytes: number;
  format: string;
}

const MAX_BYTES = 195 * 1024; // Strictly under 200KB

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image"));
    img.src = src;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Failed to read compressed image"));
    reader.readAsDataURL(blob);
  });
}

/**
 * Compresses any uploaded photo/screenshot on the client to <200KB WebP/JPEG
 * before sending it to the server or Supabase Storage.
 */
export async function compressImageToUnder200KB(
  file: File,
  maxDimension = 1280
): Promise<CompressedImageResult> {
  const originalBytes = file.size;
  const rawUrl = URL.createObjectURL(file);

  try {
    const img = await loadImageElement(rawUrl);
    let width = img.naturalWidth || img.width;
    let height = img.naturalHeight || img.height;

    if (width > maxDimension || height > maxDimension) {
      const ratio = Math.min(maxDimension / width, maxDimension / height);
      width = Math.max(1, Math.round(width * ratio));
      height = Math.max(1, Math.round(height * ratio));
    }

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Canvas 2D unavailable");
    }

    let bestBlob: Blob | null = null;
    let chosenFormat = "image/webp";

    // Try WebP first; fallback to JPEG if WebP encoding isn't supported
    for (const mime of ["image/webp", "image/jpeg"]) {
      let scale = 1;
      for (let resizePass = 0; resizePass < 3; resizePass++) {
        canvas.width = Math.max(1, Math.round(width * scale));
        canvas.height = Math.max(1, Math.round(height * scale));
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        for (let q = 0.85; q >= 0.35; q -= 0.12) {
          const blob = await canvasToBlob(canvas, mime, q);
          if (!blob) continue;
          if (!bestBlob || blob.size < bestBlob.size) {
            bestBlob = blob;
            chosenFormat = blob.type || mime;
          }
          if (blob.size <= MAX_BYTES) {
            const dataUrl = await blobToDataUrl(blob);
            return {
              dataUrl,
              originalBytes,
              compressedBytes: blob.size,
              format: blob.type || mime,
            };
          }
        }
        scale *= 0.72;
      }
    }

    if (bestBlob) {
      const dataUrl = await blobToDataUrl(bestBlob);
      return {
        dataUrl,
        originalBytes,
        compressedBytes: bestBlob.size,
        format: chosenFormat,
      };
    }

    // Ultimate fallback: read original file
    const fallbackUrl = await blobToDataUrl(file);
    return {
      dataUrl: fallbackUrl,
      originalBytes,
      compressedBytes: originalBytes,
      format: file.type || "image/jpeg",
    };
  } finally {
    URL.revokeObjectURL(rawUrl);
  }
}

export function formatBytesKB(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  return `${Math.round(bytes / 1024)} KB`;
}
