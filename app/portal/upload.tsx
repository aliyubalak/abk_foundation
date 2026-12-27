"use client";
import { useEffect, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";
import type { Photo } from "../model";

export type FileMap = Map<string, { url: string; blob: Blob }>;
async function optimise(file: File) {
  if (
    !["image/png", "image/jpeg", "image/webp"].includes(file.type) ||
    file.size > 18000000
  )
    throw Error("Choose a JPEG, WebP or PNG photo under 18 MB.");
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    throw Error("This photo could not be opened. Please try another image.");
  }
  const canvas = document.createElement("canvas");
  const factor = Math.min(1, 1920 / Math.max(image.width, image.height));
  canvas.width = Math.max(1, Math.round(factor * image.width));
  canvas.height = Math.max(1, Math.round(factor * image.height));
  const context = canvas.getContext("2d")!;
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  for (const quality of [0.85, 0.72, 0.6]) {
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/jpeg", quality),
    );
    if (blob && blob.size <= 1600000) return blob;
  }
  throw Error("The photo is too large. Try a smaller image.");
}
export function PhotoFields({
  initial,
  files,
  homepage = false,
  working,
}: {
  initial: Photo[];
  files: FileMap;
  homepage?: boolean;
  working: (b: boolean) => void;
}) {
  const limit = homepage ? 6 : 8;
  const [photos, set] = useState(initial);
  const [error, fail] = useState("");
  const [busy, toggle] = useState(false);
  const picker = useRef<HTMLInputElement>(null);
  const replace = useRef(-1);
  useEffect(
    () => () => {
      files.forEach((f) => URL.revokeObjectURL(f.url));
      files.clear();
    },
    [files],
  );
  async function add(input: FileList) {
    const next = [...photos];
    const picked = Array.from(input);
    if (!picked.length) return;
    if (
      (replace.current === -1 ? next.length : next.length - 1) + picked.length >
      limit
    ) {
      fail("Use a maximum of " + limit + " photos.");
      return;
    }
    toggle(true);
    working(true);
    fail("");
    try {
      for (const file of picked) {
        const blob = await optimise(file);
        const src = "upload-" + crypto.randomUUID();
        files.set(src, { url: URL.createObjectURL(blob), blob });
        const newItem = { src, alt: "" };
        if (replace.current < 0) next.push(newItem);
        else next[replace.current] = newItem;
      }
      set(next);
    } catch (e) {
      fail((e as Error).message);
    } finally {
      toggle(false);
      working(false);
    }
  }
  function pick(index: number) {
    replace.current = index;
    if (!picker.current) return;
    picker.current.multiple = index === -1;
    picker.current.click();
  }
  const newPhotos = photos.some((p) => files.has(p.src));
  return (
    <fieldset disabled={busy} className="photoFields">
      <legend>{homepage ? "Homepage photos" : "Photos"}</legend>
      <p>
        {homepage
          ? "The first photo appears when the page opens. Choose landscape photos with the subject near the centre. Keep at least one photo."
          : "Add up to eight photos from this tutorial."}{" "}
        JPEG, PNG or WebP up to 18 MB each.
      </p>
      <input type="hidden" name="photos" value={JSON.stringify(photos)} />
      <input
        type="file"
        hidden
        ref={picker}
        accept="image/png,image/jpeg,image/webp"
        onChange={(e) => {
          if (e.target.files) add(e.target.files);
          e.target.value = "";
        }}
      />
      {photos.map((p, i) => (
        <div key={p.src} className="photoRow">
          <img src={files.get(p.src)?.url || p.src} alt={p.alt} />
          <div>
            <label>
              Photo description
              <input
                value={p.alt}
                required
                maxLength={180}
                onChange={(e) =>
                  set(
                    photos.map((ph, j) =>
                      j === i ? { ...ph, alt: e.target.value } : ph,
                    ),
                  )
                }
              />
            </label>
            <div className="rowBtns">
              {i !== 0 && (
                <button
                  type="button"
                  onClick={() => set([p, ...photos.filter((x) => x !== p)])}
                >
                  Make first
                </button>
              )}
              <button type="button" onClick={() => pick(i)}>
                Replace
              </button>
              {(!homepage || photos.length > 1) && (
                <button
                  type="button"
                  className="danger"
                  onClick={() => set(photos.filter((x) => x !== p))}
                >
                  Remove
                </button>
              )}
            </div>
          </div>
        </div>
      ))}
      {photos.length < limit && (
        <button type="button" className="btn outline" onClick={() => pick(-1)}>
          <ImagePlus size={18} />
          {busy ? "Preparing…" : "Add photos"}
        </button>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}
      {newPhotos && (
        <label className="check consent" key={photos.map((p) => p.src).join()}>
          <input type="checkbox" name="consent" required value="yes" />I have
          permission to publish these photos, including guardian permission for
          anyone under 18. No private student details are visible.
        </label>
      )}
    </fieldset>
  );
}
