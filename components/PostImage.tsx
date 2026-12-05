"use client";

import { useRef } from "react";

// Click an update image to view it full-page. A native <dialog> does
// the whole job with no new dependency: showModal() gives Esc-to-close
// and a dimmed ::backdrop, and the zoom reuses the already-downloaded
// inline bytes — no second fetch.
export default function PostImage({ src }: { src: string }) {
  const zoom = useRef<HTMLDialogElement>(null);

  // The button wrapper makes the zoom keyboard-operable (focus + Enter
  // opens); the image stays decorative (alt="") as before — the post's
  // text is the content, the image is its proof.
  return (
    <>
      <button
        type="button"
        className="updates__image-btn"
        aria-label="View image full-page"
        onClick={() => zoom.current?.showModal()}
      >
        <img src={src} alt="" loading="lazy" className="updates__image" />
      </button>
      <dialog
        ref={zoom}
        className="post-zoom"
        aria-label="Image preview"
        onClick={(event) => {
          // Clicking the dimmed area (the dialog itself, not the
          // image inside it) closes the zoom — the common lightbox
          // instinct.
          if (event.target === event.currentTarget) {
            zoom.current?.close();
          }
        }}
      >
        <img src={src} alt="" className="post-zoom__image" />
      </dialog>
    </>
  );
}
