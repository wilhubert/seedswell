"use client";

import { useRef, useState } from "react";
import { downscaleImage } from "@/lib/downscale-image";

// Image attachment for the founder-update composer. The update body is
// the post; the image is optional proof. 1600px WebP at q0.92 keeps
// screenshot text crisp in the 80vw full-page zoom up to ~2000px
// viewports — avatars use q0.85 because faces tolerate it, but UI
// screenshots are thin text and hard edges, which lower quality
// visibly softens. Same pre-upload downscale as avatars, no cold
// archive (posts have no bigger future render to re-derive for).
const MAX_EDGE = 1600;
const WEBP_QUALITY = 0.92;

// Mirrors IMAGE_MAX_BYTES in app/seeds/[id]/actions.ts: the picker
// never attaches an oversized file, so the server bound's friendly
// error (not Next's "Body exceeded" page) is what the user would see.
const IMAGE_MAX_BYTES = 2 * 1024 * 1024;

function kilobytes(bytes: number) {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function downscale(file: File): Promise<File> {
  return downscaleImage(file, {
    maxEdge: MAX_EDGE,
    quality: WEBP_QUALITY,
    name: "post.webp",
  });
}

// Same nameless-to-hidden pair as AvatarPicker: the visible picker
// never submits anything itself; the hidden "image" input carries the
// downscaled copy the action uploads. When downscaling fails (exotic
// format, old browser) the original IS the upload, validated server-
// side either way.
export default function PostImagePicker() {
  const imageInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<{
    text: string;
    error: boolean;
  } | null>(null);

  function attach(file: File | null) {
    const transfer = new DataTransfer();
    if (file) {
      transfer.items.add(file);
    }
    if (imageInput.current) imageInput.current.files = transfer.files;
  }

  async function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      attach(null);
      setStatus(null);
      return;
    }
    // Too large even as an original: attach nothing, and clear the
    // hidden input so a previous pick cannot ride along.
    if (file.size > IMAGE_MAX_BYTES) {
      attach(null);
      setStatus({ text: "Image must be 2 MB or smaller.", error: true });
      return;
    }
    try {
      const processed = await downscale(file);
      attach(processed);
      setStatus(
        processed === file
          ? { text: file.name, error: false }
          : {
              text: `${file.name} — optimized to ${kilobytes(processed.size)}`,
              error: false,
            },
      );
    } catch {
      attach(file);
      setStatus({ text: `${file.name} — not optimized`, error: false });
    }
  }

  return (
    <>
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleChange}
        aria-label="Attach an image"
      />
      <input ref={imageInput} type="file" name="image" hidden />
      {status && (
        <span className={`post-image-picker__status${status.error ? " post-image-picker__status--error" : ""}`}>
          {status.text}
        </span>
      )}
    </>
  );
}
