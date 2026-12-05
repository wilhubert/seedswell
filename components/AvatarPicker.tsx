"use client";

import { useRef, useState } from "react";
import { downscaleImage } from "@/lib/downscale-image";

// The picker downscales the chosen photo in the browser before it is
// submitted: the avatar only ever renders at 162px or smaller, so a
// 400px WebP (~20-40 KB) is the full-resolution copy for every surface
// — profile card, board rows, watcher chips. That keeps both the stored
// object and every page-load's egress near-flat instead of passing a
// multi-megabyte original through a 24px <img>.
const MAX_EDGE = 400;
const WEBP_QUALITY = 0.85;

// Mirrors PHOTO_MAX_BYTES in app/u/[username]/actions.ts. The server
// bound alone cannot produce its friendly error for an oversized pick:
// Next rejects the POST body before any action code runs, so the user
// would land on the framework's "Body exceeded" page instead. The
// picker checks first and never attaches an oversized file.
const PHOTO_MAX_BYTES = 2 * 1024 * 1024;

function kilobytes(bytes: number) {
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

async function downscale(file: File): Promise<File> {
  return downscaleImage(file, {
    maxEdge: MAX_EDGE,
    quality: WEBP_QUALITY,
    name: "avatar.webp",
  });
}

// Both inputs are nameless-to-hidden pairs: the visible picker never
// submits anything itself. "photo" carries the downscaled display copy
// that avatar_url will point at; "photo_original" carries the untouched
// original as a cold archive — nothing ever renders it, so it costs
// storage only, and a future bigger-avatar design can re-derive from
// it. When downscaling fails (exotic format, old browser) the original
// IS the display copy, so nothing is archived twice. The server action
// re-validates type and the 2 MB bound on both files either way.
export default function AvatarPicker() {
  const photoInput = useRef<HTMLInputElement>(null);
  const originalInput = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<{
    text: string;
    error: boolean;
  } | null>(null);

  function attach(display: File | null, archive: File | null) {
    const displayTransfer = new DataTransfer();
    const archiveTransfer = new DataTransfer();
    if (display) {
      displayTransfer.items.add(display);
    }
    if (archive) {
      archiveTransfer.items.add(archive);
    }
    if (photoInput.current) photoInput.current.files = displayTransfer.files;
    if (originalInput.current)
      originalInput.current.files = archiveTransfer.files;
  }

  async function handleChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      attach(null, null);
      setStatus(null);
      return;
    }
    // Too large to archive: attach nothing at all — a silently partial
    // upload (display copy without the original) would be a fake
    // success state. Clearing both inputs also prevents the previous
    // pick from riding along under the new filename.
    if (file.size > PHOTO_MAX_BYTES) {
      attach(null, null);
      setStatus({ text: "Photo must be 2 MB or smaller.", error: true });
      return;
    }
    try {
      const processed = await downscale(file);
      attach(processed, processed === file ? null : file);
      setStatus(
        processed === file
          ? { text: file.name, error: false }
          : {
              text: `${file.name} — optimized to ${kilobytes(processed.size)}`,
              error: false,
            },
      );
    } catch {
      attach(file, null);
      setStatus({ text: `${file.name} — not optimized`, error: false });
    }
  }

  return (
    <>
      <input
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleChange}
      />
      <input ref={photoInput} type="file" name="photo" hidden />
      <input ref={originalInput} type="file" name="photo_original" hidden />
      {status && (
        <span
          className={`avatar-picker__status${
            status.error ? " avatar-picker__status--error" : ""
          }`}
        >
          {status.text}
        </span>
      )}
    </>
  );
}
