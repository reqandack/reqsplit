import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const groq = new Groq();

    const transcription = await groq.audio.transcriptions.create({
      file: file,
      model: "whisper-large-v3",
      response_format: "verbose_json",
      timestamp_granularities: ["segment"],
      language: "ja",
    });

    const segments = (transcription as { segments?: { start: number; end: number; text: string }[] }).segments || [];

    return NextResponse.json({
      text: transcription.text,
      segments: segments.map((seg, i) => ({
        id: i,
        start: seg.start,
        end: seg.end,
        text: seg.text.trim(),
      })),
    });
  } catch (error) {
    console.error("Transcription error:", error);
    return NextResponse.json(
      { error: "Transcription failed: " + (error as Error).message },
      { status: 500 }
    );
  }
}
