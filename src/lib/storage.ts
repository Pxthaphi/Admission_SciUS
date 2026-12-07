import { mkdir, rm, writeFile } from "node:fs/promises";
import nodePath from "node:path";
import { supabaseAdmin } from "@/lib/supabase";

const BUCKET = "admission";

/**
 * Development only: with LOCAL_FILES_DIR set (.env.local), uploads go to that folder instead
 * of Supabase, so testing against the local database never touches the real bucket.
 * /api/files reads the same folder first.
 */
function localPath(filePath: string) {
  const dir = process.env.LOCAL_FILES_DIR;
  if (!dir || process.env.NODE_ENV === "production") return null;
  const root = nodePath.resolve(dir);
  const full = nodePath.resolve(root, filePath);
  return full.startsWith(root + nodePath.sep) ? full : null;
}

export async function putFile(filePath: string, data: ArrayBuffer, contentType: string): Promise<string | null> {
  const local = localPath(filePath);
  if (local) {
    await mkdir(nodePath.dirname(local), { recursive: true });
    await writeFile(local, new Uint8Array(data));
    return null;
  }
  const { data: buckets } = await supabaseAdmin.storage.listBuckets();
  if (!buckets?.find((b) => b.name === BUCKET)) {
    // Private: files are served only through /api/files, which checks who is asking.
    await supabaseAdmin.storage.createBucket(BUCKET, { public: false });
  }
  const { error } = await supabaseAdmin.storage.from(BUCKET).upload(filePath, data, { contentType, upsert: true });
  return error ? error.message : null;
}

export async function removeFile(filePath: string) {
  if (!filePath || filePath.startsWith("http")) return;
  const local = localPath(filePath);
  if (local) {
    await rm(local, { force: true });
    return;
  }
  const { error } = await supabaseAdmin.storage.from(BUCKET).remove([filePath]);
  if (error) console.error("Storage delete error:", error, "path:", filePath);
}
