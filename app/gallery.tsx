"use client";
import { useRef, useState } from "react";
import { X } from "lucide-react";
import type { Photo } from "./model";
export function Gallery({ photos }: { photos: Photo[] }) {
  const box = useRef<HTMLDialogElement>(null);
  const [index, set] = useState(0);
  const safeIndex = Math.min(index, photos.length - 1);
  return (
    <div className="gallery">
      {photos.map((p, i) => (
        <button
          type="button"
          key={i}
          onClick={() => {
            set(i);
            box.current?.showModal();
          }}
        >
          <img
            src={p.src.startsWith("/api/original/") ? p.src + "-small" : p.src}
            alt={p.alt}
            loading="lazy"
          />
        </button>
      ))}
      <dialog ref={box} aria-label="Photo viewer" className="lightbox">
        <button
          aria-label="Close photo"
          className="close"
          onClick={() => box.current?.close()}
        >
          <X />
        </button>
        <img
          loading="lazy"
          src={photos[safeIndex].src}
          alt={photos[safeIndex].alt}
        />
        <div>
          <p>{photos[safeIndex].alt}</p>
          {photos.length > 1 && (
            <button
              className="btn"
              onClick={() => set((index + 1) % photos.length)}
            >
              Next photo
            </button>
          )}
        </div>
      </dialog>
    </div>
  );
}
