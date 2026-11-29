import { IMAGE_TYPES, loadFile, safeFileName } from "@/lib/archive/files";

/**
 * An uploaded file. Pictures display inline; everything else downloads, and nothing served from here can run
 * as a page (sandboxed, no sniffing), whatever was uploaded.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string; name: string }> }) {
  const { id } = await params;
  const file = await loadFile(id);
  if (!file) return new Response("Not found", { status: 404 });

  const image = IMAGE_TYPES.has(file.meta.type);
  const name = safeFileName(file.meta.name);
  return new Response(file.data, {
    headers: {
      "Content-Type": image ? file.meta.type : file.meta.type || "application/octet-stream",
      "Content-Length": String(file.data.byteLength),
      "Content-Disposition": `${image ? "inline" : "attachment"}; filename="${name}"`,
      // A file's id never points at anything else, so it can be cached for good.
      "Cache-Control": "public, max-age=31536000, immutable",
      // nosniff and a sandboxing policy come from next.config.ts's headers for this path.
    },
  });
}
