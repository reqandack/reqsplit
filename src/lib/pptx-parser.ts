import JSZip from "jszip";
import { XMLParser } from "fast-xml-parser";

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
});

interface ParsedSlide {
  index: number;
  texts: string[];
  imageData: { data: Buffer; ext: string }[];
}

export async function parsePptx(
  file: File | ArrayBuffer
): Promise<{ slides: ParsedSlide[]; images: string[] }> {
  const buffer = file instanceof File ? await file.arrayBuffer() : file;
  const zip = await JSZip.loadAsync(buffer);

  const mediaFiles = new Map<string, { data: Buffer; ext: string }>();
  for (const [path, zipEntry] of Object.entries(zip.files)) {
    if (path.startsWith("ppt/media/") && !zipEntry.dir) {
      const data = await zipEntry.async("nodebuffer");
      const ext = path.split(".").pop() || "png";
      mediaFiles.set(path, { data, ext });
    }
  }

  const slideFiles = Object.keys(zip.files)
    .filter((p) => /^ppt\/slides\/slide\d+\.xml$/.test(p))
    .sort((a, b) => {
      const na = parseInt(a.match(/slide(\d+)/)?.[1] || "0");
      const nb = parseInt(b.match(/slide(\d+)/)?.[1] || "0");
      return na - nb;
    });

  const slides: ParsedSlide[] = [];

  for (let i = 0; i < slideFiles.length; i++) {
    const slidePath = slideFiles[i];
    const slideXml = await zip.files[slidePath].async("text");
    const parsed = parser.parse(slideXml);

    const texts = extractTextsFromSlide(parsed);

    const relsPath = `ppt/slides/_rels/slide${i + 1}.xml.rels`;
    const imageData: { data: Buffer; ext: string }[] = [];

    if (zip.files[relsPath]) {
      const relsXml = await zip.files[relsPath].async("text");
      const relsParsed = parser.parse(relsXml);
      const rels = relsParsed.Relationships?.Relationship;
      const relList = Array.isArray(rels) ? rels : rels ? [rels] : [];

      for (const rel of relList) {
        const target = rel["@_Target"] as string;
        if (
          target &&
          /\.(png|jpg|jpeg|gif|bmp|svg|emf|wmf|tiff?)$/i.test(target)
        ) {
          const mediaPath = target.startsWith("../")
            ? "ppt/" + target.replace("../", "")
            : target.startsWith("ppt/")
            ? target
            : `ppt/slides/${target}`;

          const media = mediaFiles.get(mediaPath) ||
            mediaFiles.get(target.replace("../", "ppt/"));

          if (media) {
            imageData.push(media);
          }
        }
      }
    }

    slides.push({
      index: i,
      texts,
      imageData,
    });
  }

  const images = slides.map((slide) => {
    if (slide.imageData.length > 0) {
      const buf = slide.imageData[0];
      const mime =
        buf.ext === "jpg" || buf.ext === "jpeg"
          ? "image/jpeg"
          : buf.ext === "gif"
          ? "image/gif"
          : buf.ext === "svg"
          ? "image/svg+xml"
          : "image/png";
      return `data:${mime};base64,${buf.data.toString("base64")}`;
    }
    return "";
  });

  return { slides, images };
}

function extractTextsFromSlide(obj: unknown): string[] {
  const texts: string[] = [];

  function walk(o: unknown) {
    if (!o || typeof o !== "object") return;
    for (const [key, val] of Object.entries(o as Record<string, unknown>)) {
      if (key === "a:t" || key === "#text") {
        if (typeof val === "string" && val.trim()) {
          texts.push(val.trim());
        }
      } else if (typeof val === "object") {
        walk(val);
      }
    }
  }

  walk(obj);
  return texts;
}
