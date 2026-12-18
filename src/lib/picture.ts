/** Token pictures: checking their type, and shrinking uploads to fit on the chain. */

/** The most bytes the profiles contract stores for one picture. */
export const MAX_PICTURE = 24_000;
/** Uploads bigger than this aren't even opened. */
export const MAX_UPLOAD = 15 * 1024 * 1024;

export type PictureType = "image/png" | "image/jpeg" | "image/gif" | "image/webp";

/** What kind of picture some bytes are, from their first bytes, or null if they aren't one. */
export function pictureType(b: Uint8Array): PictureType | null {
  if (b.length < 12) return null;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b[0] === 0x47 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x38) return "image/gif";
  const text = (from: number) => String.fromCharCode(b[from]!, b[from + 1]!, b[from + 2]!, b[from + 3]!);
  if (text(0) === "RIFF" && text(8) === "WEBP") return "image/webp";
  return null;
}

/**
 * Crops an upload to a square, scales it down and saves it as a JPEG small enough to store on
 * the chain. JPEG because every browser, and every social site's link preview, can show it.
 * Runs in the browser.
 */
export async function shrink(file: File): Promise<{ bytes: Uint8Array; url: string }> {
  if (!/^image\/(png|jpeg|gif|webp)$/.test(file.type)) throw new Error("Use a PNG, JPG, GIF or WebP picture.");
  if (file.size > MAX_UPLOAD) throw new Error("That picture is over 15 MB. Try a smaller one.");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("That picture couldn't be opened. Try another one.");
  }
  const side = Math.min(bitmap.width, bitmap.height);
  for (const size of [360, 300, 240]) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#000"; // shows through where a PNG was see-through
    ctx.fillRect(0, 0, size, size);
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, size, size);
    for (let q = 0.88; q >= 0.4; q -= 0.08) {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
      if (blob && blob.size <= MAX_PICTURE) {
        bitmap.close();
        return { bytes: new Uint8Array(await blob.arrayBuffer()), url: URL.createObjectURL(blob) };
      }
    }
  }
  bitmap.close();
  throw new Error("That picture has too much detail to fit. Try a simpler one.");
}
