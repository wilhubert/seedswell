// Shared browser-side downscale for uploads (avatars, founder-update
// images): the file is compressed in the browser before anything is
// submitted, so stored objects and every page-load's egress stay
// near-flat instead of passing a multi-megabyte original through a
// small <img>. Each caller picks the edge its surfaces actually
// render at — CSS never reduces downloaded bytes.

export async function downscaleImage(
  file: File,
  { maxEdge, quality, name }: { maxEdge: number; quality: number; name: string },
): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("canvas 2d context unavailable");
  }
  context.drawImage(bitmap, 0, 0, width, height);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, "image/webp", quality),
  );
  if (!blob) {
    // toBlob(null) means the browser cannot encode WebP; the caller
    // falls back to the original file.
    throw new Error("WebP encoding unavailable");
  }
  const resized = new File([blob], name, { type: "image/webp" });
  // A tiny source can grow through re-encoding — keep the original
  // when the "optimized" copy is not actually smaller.
  return resized.size < file.size ? resized : file;
}
