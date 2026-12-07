"use client";
import { useRef, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { Avatar, Icon } from "./ui";
import { Spinner } from "./pending";

/** Crops the picked image to a centred square and shrinks it to 512px, so uploads are small and look sharp. */
async function squareImage(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const side = Math.min(bmp.width, bmp.height);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  canvas.getContext("2d")!.drawImage(bmp, (bmp.width - side) / 2, (bmp.height - side) / 2, side, side, 0, 0, 512, 512);
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("Could not read image"))), "image/webp", 0.88));
}

/** Upload, change or remove a profile photo. The photo's address is submitted with the form as `avatar_url`. */
export function AvatarUpload({ name, initial, userId, required }: { name: string; initial: string | null; userId: string; required?: boolean }) {
  const [url, setUrl] = useState<string | null>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const pick = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    if (!file.type.startsWith("image/")) return setError("Choose a photo (JPG, PNG or WebP).");
    if (file.size > 15 * 1024 * 1024) return setError("That photo is over 15 MB. Choose a smaller one.");
    setBusy(true);
    try {
      const blob = await squareImage(file);
      const path = `${userId}/${Date.now()}.webp`;
      const sb = supabaseBrowser();
      const { error: upErr } = await sb.storage.from("avatars").upload(path, blob, { contentType: "image/webp", cacheControl: "31536000" });
      if (upErr) throw upErr;
      setUrl(sb.storage.from("avatars").getPublicUrl(path).data.publicUrl);
    } catch {
      setError("The photo didn't upload. Check your connection and try again.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  };

  return (
    <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-center sm:gap-6">
      <button type="button" onClick={() => input.current?.click()} aria-label={url ? "Change photo" : "Add a photo"}
        className="group relative inline-flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-full ring-4 ring-forest-50 transition hover:ring-forest-100">
        {url ? <Avatar name={name || "You"} src={url} size={112} /> : (
          <span className="inline-flex h-full w-full flex-col items-center justify-center gap-1 bg-field text-faint"><Icon name="plus" size={26} stroke={1.8} /><span className="text-[11px] font-semibold">Add photo</span></span>
        )}
        <span className={`absolute inset-0 flex items-center justify-center bg-[rgba(14,26,20,0.45)] text-white transition ${busy ? "opacity-100" : "opacity-0 group-hover:opacity-100"}`}>
          {busy ? <Spinner size={24} /> : <span className="text-xs font-bold">{url ? "Change" : "Upload"}</span>}
        </span>
      </button>
      <div className="flex flex-col items-center gap-2 sm:items-start">
        <span className="text-[15px] font-bold">Profile photo{required ? "" : " (optional)"}</span>
        <span className="text-center text-[13px] text-slate sm:text-left">A clear photo of your face helps the team and clients recognise you.</span>
        <div className="flex gap-2">
          <button type="button" onClick={() => input.current?.click()} disabled={busy} className="h-9 rounded-full bg-forest-50 px-4 text-[13px] font-bold text-forest-700 disabled:opacity-60">{url ? "Change photo" : "Upload photo"}</button>
          {url && <button type="button" onClick={() => setUrl(null)} disabled={busy} className="h-9 rounded-full px-3 text-[13px] font-semibold text-[#B42318] hover:bg-[#FDECEC]">Remove</button>}
        </div>
        {error && <span className="text-xs font-semibold text-[#B42318]">{error}</span>}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} onChange={(e) => pick(e.target.files?.[0])} />
      <input type="hidden" name="avatar_url" value={url ?? ""} />
    </div>
  );
}
