import { NextResponse } from "next/server";
import { createSession, getSession } from "@/lib/store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const existingId = searchParams.get("id");

  if (existingId) {
    const existing = getSession(existingId);
    if (existing) {
      return NextResponse.json({ session: existing });
    }
  }

  const session = createSession();
  return NextResponse.json({ session });
}
