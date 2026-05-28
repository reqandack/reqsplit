import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";

export async function POST(req: NextRequest) {
  try {
    const { scripts, segments } = await req.json();

    if (!scripts || !segments || !Array.isArray(scripts) || !Array.isArray(segments)) {
      return NextResponse.json(
        { error: "Missing scripts or segments" },
        { status: 400 }
      );
    }

    const groq = new Groq();

    const segmentList = segments
      .map((s: { start: number; end: number; text: string }) =>
        `[${s.start.toFixed(2)}s - ${s.end.toFixed(2)}s] ${s.text}`
      )
      .join("\n");

    const scriptList = scripts
      .map((s: { index: number; script: string }, i: number) =>
        `Slide ${i + 1}: ${s.script || "(no script)"}`
      )
      .join("\n");

    const prompt = `You are an expert at aligning presentation slide scripts with audio transcription timestamps.

Given:
1. A list of slides with their scripts
2. Audio transcription segments with timestamps

Match each slide to the correct audio segment(s) by finding the best correspondence between the script text and the transcribed text. Return a JSON array where each element has:
- slideIndex: the slide number (0-based)
- start: start time in seconds
- end: end time in seconds
- text: the matched transcription text

Rules:
- Each slide must be matched to a contiguous time range
- Coverage should be as complete as possible - don't leave large gaps
- If a script is empty, estimate the time range based on surrounding matches
- Return ONLY the JSON array, no other text

Slides:
${scriptList}

Transcription Segments:
${segmentList}`;

    const completion = await groq.chat.completions.create({
      model: "openai/gpt-oss-120b",
      messages: [
        {
          role: "system",
          content:
            "You are a precise audio-to-slide matching assistant. Always respond with valid JSON only.",
        },
        { role: "user", content: prompt },
      ],
      temperature: 0.1,
      max_tokens: 4096,
    });

    const content = completion.choices[0]?.message?.content || "[]";

    const jsonMatch = content.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      return NextResponse.json({ error: "Failed to parse matching result" }, { status: 500 });
    }

    const matched = JSON.parse(jsonMatch[0]);

    return NextResponse.json({ matched });
  } catch (error) {
    console.error("Matching error:", error);
    return NextResponse.json(
      { error: "Matching failed: " + (error as Error).message },
      { status: 500 }
    );
  }
}
