import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { supabaseAdmin } from "@/lib/supabase";
import { prisma } from "@/lib/prisma";
import { readFile } from "node:fs/promises";
import nodePath from "node:path";

const contentTypeMap: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/**
 * Local development only: when LOCAL_FILES_DIR is set (in .env.local), files are read from
 * that folder before trying Supabase, so a local test database can point at mock documents.
 */
async function readLocalFile(filePath: string) {
  const dir = process.env.LOCAL_FILES_DIR;
  if (!dir || process.env.NODE_ENV === "production") return null;
  const root = nodePath.resolve(dir);
  const full = nodePath.resolve(root, filePath);
  if (!full.startsWith(root + nodePath.sep)) return null;
  try {
    return await readFile(full);
  } catch {
    return null;
  }
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ path: string[] }> }
) {
  // Must be logged in
  const session = await auth();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { path } = await params;
  const filePath = path.join("/");
  if (path.some((part) => part === ".." || part === "." || part === "")) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  // Staff may open any file. A student may open only files recorded on their own documents.
  const role = (session.user as { role?: string } | undefined)?.role;
  if (role === "student") {
    const studentId = Number(session.user?.id);
    const owned = Number.isInteger(studentId)
      ? await prisma.document.findFirst({
          where: {
            studentId,
            OR: [{ fileUrl: filePath }, { fileUrl: `/api/files/${filePath}` }, { fileUrl: { endsWith: `/admission/${filePath}` } }],
          },
          select: { id: true },
        })
      : null;
    if (!owned) return NextResponse.json({ error: "File not found" }, { status: 404 });
  } else if (!role) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const ext = filePath.split(".").pop()?.toLowerCase() || "";
  const headers = {
    "Content-Type": contentTypeMap[ext] || "application/octet-stream",
    "Cache-Control": "private, max-age=3600",
  };

  const local = await readLocalFile(filePath);
  if (local) return new NextResponse(new Uint8Array(local), { headers });

  const { data, error } = await supabaseAdmin.storage
    .from("admission")
    .download(filePath);

  if (error || !data) {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }

  return new NextResponse(data, { headers });
}
