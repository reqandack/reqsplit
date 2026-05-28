import { NextRequest, NextResponse } from "next/server";
import { parsePptx } from "@/lib/pptx-parser";

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const file = formData.get("file") as File;

    if (!file) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }

    const { slides, images } = await parsePptx(file);

    return NextResponse.json({
      slides: slides.map((s, i) => ({
        index: i,
        texts: s.texts,
        imageUrl: images[i],
      })),
      totalSlides: slides.length,
    });
  } catch (error) {
    console.error("PPTX conversion error:", error);
    return NextResponse.json(
      { error: "Failed to convert PPTX: " + (error as Error).message },
      { status: 500 }
    );
  }
}
