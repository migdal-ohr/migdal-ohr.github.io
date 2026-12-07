import { useEffect, useState } from "react";
import { User } from "lucide-react";
import { api, isDemoMode } from "@/lib/api";
import { supabase } from "@/integrations/supabase/client";
import { cn } from "@/lib/utils";

const TTL = 60 * 60;
const urlCache = new Map<string, { url: string; at: number }>();
const fresh = (p: string) => {
  const hit = urlCache.get(p);
  return hit && Date.now() - hit.at < (TTL - 600) * 1000 ? hit.url : null;
};

/* Batch signed-URL requests: a list of 100 students asks once, not 100 times. */
let queue: { path: string; resolve: (u: string | null) => void }[] = [];
let timer: ReturnType<typeof setTimeout> | null = null;
const flush = async () => {
  const batch = queue;
  queue = [];
  timer = null;
  const paths = [...new Set(batch.map((b) => b.path))];
  let map = new Map<string, string | null>();
  try {
    if (isDemoMode()) throw new Error("demo");
    const { data } = await supabase.storage.from("student-photos").createSignedUrls(paths, TTL);
    map = new Map((data ?? []).map((d) => [d.path ?? "", d.signedUrl ?? null]));
  } catch {
    await Promise.all(paths.map(async (p) => map.set(p, await api.photoUrl(p).catch(() => null))));
  }
  for (const [p, u] of map) if (u) urlCache.set(p, { url: u, at: Date.now() });
  for (const b of batch) b.resolve(map.get(b.path) ?? null);
};
const signedUrl = (path: string): Promise<string | null> => {
  const hit = fresh(path);
  if (hit) return Promise.resolve(hit);
  return new Promise((resolve) => {
    queue.push({ path, resolve });
    if (!timer) timer = setTimeout(flush, 25);
  });
};

/** Shows a student's photo — legacy inline (photoUrl) or Storage path (photoPath, signed URL). */
export const StudentAvatar = ({
  photoUrl,
  photoPath,
  name,
  className,
  iconSize = 28,
}: {
  photoUrl?: string;
  photoPath?: string;
  name: string;
  className?: string;
  iconSize?: number;
}) => {
  const [src, setSrc] = useState<string | null>(() => (photoPath ? fresh(photoPath) : photoUrl || null));

  useEffect(() => {
    let alive = true;
    if (photoPath) {
      signedUrl(photoPath).then((u) => alive && u && setSrc(u));
    } else {
      setSrc(photoUrl || null);
    }
    return () => {
      alive = false;
    };
  }, [photoPath, photoUrl]);

  return (
    <div className={cn("overflow-hidden flex items-center justify-center shrink-0", className)}>
      {src ? <img src={src} alt={name} loading="lazy" className="w-full h-full object-cover" /> : <User size={iconSize} />}
    </div>
  );
};
