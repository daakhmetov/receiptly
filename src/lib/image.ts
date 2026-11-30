/**
 * Downscales a photo in the browser before upload. Phone photos are 3–12 MB; the model
 * reads a receipt fine at ~2000 px on the long side, which is ~300–600 KB as JPEG.
 * This keeps requests under Vercel's 4.5 MB body limit and makes scans faster.
 */
export async function loadImage(src: Blob | string): Promise<HTMLImageElement | ImageBitmap> {
  if (typeof src !== "string" && "createImageBitmap" in window) {
    try {
      return await createImageBitmap(src, { imageOrientation: "from-image" });
    } catch {
      /* fall back to <img> (e.g. HEIC on some browsers) */
    }
  }
  const url = typeof src === "string" ? src : URL.createObjectURL(src);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return img;
  } finally {
    if (typeof src !== "string") setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

export function toJpeg(img: HTMLImageElement | ImageBitmap, maxSide: number, quality: number) {
  const w = "naturalWidth" in img ? img.naturalWidth : img.width;
  const h = "naturalHeight" in img ? img.naturalHeight : img.height;
  const scale = Math.min(1, maxSide / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * scale);
  canvas.height = Math.round(h * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", quality);
}

/** Returns the upload image and a small thumbnail to keep with the receipt. */
export async function prepareReceiptImage(src: Blob | string) {
  const img = await loadImage(src);
  return { upload: toJpeg(img, 2000, 0.85), thumb: toJpeg(img, 480, 0.6) };
}
