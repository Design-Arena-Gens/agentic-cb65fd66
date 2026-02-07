import { NextResponse } from "next/server";
import { chunkText, getSession, upsertSession } from "@/lib/store";

const SUPPORTED_MIME_TYPES = [
  "application/pdf",
  "text/plain",
  "text/markdown",
  "application/epub+zip"
];

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024;

const bufferToUtf8 = (buffer: ArrayBuffer) => Buffer.from(buffer).toString("utf8");

const isPdf = (file: File) =>
  file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

const isPlainText = (file: File) =>
  file.type.startsWith("text/") ||
  file.name.toLowerCase().endsWith(".txt") ||
  file.name.toLowerCase().endsWith(".md");

const decodePdf = async (data: ArrayBuffer) => {
  const pdfParse = (await import("pdf-parse")).default;
  const buffer = Buffer.from(data);
  const result = await pdfParse(buffer);
  return result.text;
};

export async function POST(request: Request) {
  const formData = await request.formData();
  const sessionId = formData.get("sessionId");
  const file = formData.get("file");

  if (!sessionId || typeof sessionId !== "string") {
    return NextResponse.json({ error: "Missing session identifier." }, { status: 400 });
  }

  const session = getSession(sessionId);
  if (!session) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Upload a valid file." }, { status: 400 });
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return NextResponse.json(
      { error: "File exceeds the 25MB size limit. Please upload a smaller book." },
      { status: 413 }
    );
  }

  if (!SUPPORTED_MIME_TYPES.includes(file.type) && !isPdf(file) && !isPlainText(file)) {
    return NextResponse.json(
      {
        error: "Unsupported format. Upload a PDF, EPUB, TXT, or Markdown book."
      },
      { status: 415 }
    );
  }

  const arrayBuffer = await file.arrayBuffer();
  let extractedText = "";

  try {
    if (isPdf(file)) {
      extractedText = await decodePdf(arrayBuffer);
    } else if (file.type === "application/epub+zip" || file.name.toLowerCase().endsWith(".epub")) {
      return NextResponse.json(
        {
          error: "EPUB uploads are not supported yet. Please convert to PDF or TXT."
        },
        { status: 415 }
      );
    } else if (isPlainText(file)) {
      extractedText = bufferToUtf8(arrayBuffer);
    } else {
      extractedText = bufferToUtf8(arrayBuffer);
    }
  } catch (error) {
    console.error("Upload parse failure", error);
    return NextResponse.json(
      { error: "Failed to parse the book. Try a different format or file." },
      { status: 422 }
    );
  }

  const chunks = chunkText(extractedText);

  upsertSession({
    ...session,
    title: session.title ?? file.name,
    sourceName: file.name,
    chunks,
    tokenCount: extractedText.split(/\s+/g).filter(Boolean).length,
    updatedAt: Date.now()
  });

  return NextResponse.json({
    success: true,
    metadata: {
      sessionId,
      fileName: file.name,
      chunkCount: chunks.length,
      tokenCount: chunks.reduce((sum, chunk) => sum + chunk.text.split(" ").length, 0)
    }
  });
}
