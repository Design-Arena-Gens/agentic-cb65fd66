import { NextResponse } from "next/server";
import { getSession } from "@/lib/store";
import { answerQuestion } from "@/lib/qa";

export async function POST(request: Request) {
  const body = await request.json().catch(() => null);
  if (!body) {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }

  const { sessionId, question } = body as { sessionId?: string; question?: string };

  if (!sessionId) {
    return NextResponse.json({ error: "Session is required." }, { status: 400 });
  }

  if (!question || typeof question !== "string" || !question.trim()) {
    return NextResponse.json({ error: "Ask a valid question." }, { status: 400 });
  }

  const session = getSession(sessionId);
  if (!session) {
    return NextResponse.json({ error: "Session not found." }, { status: 404 });
  }

  const result = answerQuestion(session, question);

  return NextResponse.json({
    answer: result.answer,
    context: result.context,
    sessionId
  });
}
