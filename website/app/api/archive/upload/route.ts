import { NextResponse } from "next/server";

import { fileUrl, IMAGE_TYPES, MAX_UPLOAD_BYTES, saveFile } from "@/lib/archive/files";
import { authorFor } from "@/lib/archive/owners";
import { getSessionUser } from "@/lib/auth/session";

/** The editor's "Attach": one file per request, from a signed-in author only. Answers with where it's served. */
export async function POST(request: Request) {
  const author = authorFor(await getSessionUser());
  if (!author) return NextResponse.json({ error: "Sign in as an author to attach files." }, { status: 401 });

  const form = await request.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File) || !file.size) return NextResponse.json({ error: "Choose a file to attach." }, { status: 400 });
  if (file.size > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: `${file.name} is over 4.5 MB. Attach a smaller file.` }, { status: 413 });
  }

  const type = file.type || "application/octet-stream";
  const id = await saveFile(await file.arrayBuffer(), {
    name: file.name.slice(0, 200),
    type,
    size: file.size,
    uploadedBy: author.slug,
    uploadedAt: new Date().toISOString(),
  });
  return NextResponse.json({ url: fileUrl(id, file.name), name: file.name, image: IMAGE_TYPES.has(type) });
}
