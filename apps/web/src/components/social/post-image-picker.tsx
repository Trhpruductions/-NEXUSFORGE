"use client";

import { useRef, useState } from "react";
import axios from "axios";
import { ImagePlus, Loader2, X } from "lucide-react";
import { createUploadPresign, getApiErrorMessage } from "@/lib/api";
import { useAuthStore } from "@/store/auth-store";

const IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

/** The picture for a new post. Posts only take pictures uploaded to us, so there is no link box. */
export function usePostImage() {
  const { accessToken, csrfToken } = useAuthStore();
  const [url, setUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    setError(null);
    if (!IMAGE_TYPES.includes(file.type)) {
      setError("Pick a PNG, JPEG, GIF or WebP picture.");
      return;
    }
    setUploading(true);
    try {
      // The server checks the size against your plan and says why if it is too big.
      const presign = await createUploadPresign(accessToken!, csrfToken!, { filename: file.name, contentType: file.type, size: file.size });
      const put = await fetch(presign.uploadUrl, { method: "PUT", headers: { "Content-Type": file.type }, body: file });
      if (!put.ok) {
        const detail = (await put.json().catch(() => null)) as { error?: string } | null;
        throw new Error(detail?.error ?? (put.status === 413 ? "That picture is too big to upload." : "The picture didn't upload. Please try again."));
      }
      setUrl(presign.fileUrl);
    } catch (failure) {
      if (axios.isAxiosError(failure)) setError(getApiErrorMessage(failure));
      // fetch throws a TypeError with a browser message when the network drops.
      else setError(failure instanceof Error && !(failure instanceof TypeError) ? failure.message : "The picture didn't upload. Please try again.");
    } finally {
      setUploading(false);
    }
  };

  const clear = () => {
    setUrl("");
    setError(null);
  };

  return { url, uploading, error, upload, clear };
}

export function PostImagePicker({ image }: { image: ReturnType<typeof usePostImage> }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const button = "nf-btn-ghost inline-flex items-center gap-1.5 rounded-lg border border-white/10 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-amber-400/50 disabled:opacity-50";

  return (
    <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        aria-label="Picture for your post"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Cleared so the same file can be picked again after removing it or after an error.
          event.target.value = "";
          if (file) void image.upload(file);
        }}
      />
      {image.url ? (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={image.url} alt="Preview of your picture" className="h-14 w-14 rounded-lg border border-white/10 object-cover" />
          <button type="button" className={button} onClick={image.clear}>
            <X className="h-3.5 w-3.5" aria-hidden="true" /> Remove picture
          </button>
        </>
      ) : (
        <button type="button" className={button} disabled={image.uploading} onClick={() => inputRef.current?.click()}>
          {image.uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />}
          {image.uploading ? "Uploading..." : "Add picture"}
        </button>
      )}
      {image.error ? <p className="w-full text-xs text-rose-300" role="alert">{image.error}</p> : null}
    </div>
  );
}
