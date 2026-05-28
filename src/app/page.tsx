"use client";

import { useState, useCallback } from "react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  FileImage,
  Music,
  Combine,
  Loader2,
  Upload,
  Download,
} from "lucide-react";
import type {
  SlideData,
  TranscriptionSegment,
  MatchedSegment,
} from "@/lib/types";
import SlidePanel from "@/components/slide-panel";
import { formatTimestamp, createWavFromBuffer } from "@/lib/audio-utils";

export default function Home() {
  const [slides, setSlides] = useState<SlideData[]>([]);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [transcription, setTranscription] = useState<TranscriptionSegment[]>([]);
  const [matchedSegments, setMatchedSegments] = useState<MatchedSegment[]>([]);
  const [activeTab, setActiveTab] = useState("slides");
  const [isProcessing, setIsProcessing] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [isMatching, setIsMatching] = useState(false);
  const [isSplitting, setIsSplitting] = useState(false);

  const handlePptxUpload = useCallback(async (file: File) => {
    setIsProcessing(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/convert-pptx", { method: "POST", body: formData });
      if (!res.ok) throw new Error((await res.json()).error || "Conversion failed");
      const data = await res.json();
      setSlides(
        data.slides.map((s: { index: number; imageUrl: string; texts: string[] }) => ({
          index: s.index,
          imageUrl: s.imageUrl,
          script: s.texts.join("\n"),
        }))
      );
    } catch (err) {
      alert("PPTX 변환 실패: " + (err as Error).message);
    } finally {
      setIsProcessing(false);
    }
  }, []);

  const handleAudioUpload = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setAudioFile(file);
    setAudioUrl(URL.createObjectURL(file));

    setIsTranscribing(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/transcribe", { method: "POST", body: formData });
      if (!res.ok) throw new Error((await res.json()).error || "Transcription failed");
      const data = await res.json();
      setTranscription(data.segments || []);
    } catch (err) {
      alert("전사 실패: " + (err as Error).message);
    } finally {
      setIsTranscribing(false);
    }
  }, []);

  const handleMatch = useCallback(async () => {
    if (slides.length === 0 || transcription.length === 0) return;
    setIsMatching(true);
    try {
      const res = await fetch("/api/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scripts: slides.map((s) => ({ index: s.index, script: s.script })),
          segments: transcription.map((t) => ({ start: t.start, end: t.end, text: t.text })),
        }),
      });
      if (!res.ok) throw new Error((await res.json()).error || "Matching failed");
      const data = await res.json();
      setMatchedSegments(data.matched);
      setActiveTab("result");
    } catch (err) {
      alert("매칭 실패: " + (err as Error).message);
    } finally {
      setIsMatching(false);
    }
  }, [slides, transcription]);

  const handleSplitAudio = useCallback(async () => {
    if (!audioFile || matchedSegments.length === 0) return;
    setIsSplitting(true);
    try {
      const arrayBuffer = await audioFile.arrayBuffer();
      const audioCtx = new AudioContext();
      const decodedBuffer = await audioCtx.decodeAudioData(arrayBuffer);

      const segmentsWithAudio = matchedSegments.map((seg) => {
        const wavBlob = createWavFromBuffer(decodedBuffer, seg.start, seg.end);
        return { ...seg, audioUrl: URL.createObjectURL(wavBlob) };
      });
      setMatchedSegments(segmentsWithAudio);
    } catch (err) {
      alert("오디오 분할 실패: " + (err as Error).message);
    } finally {
      setIsSplitting(false);
    }
  }, [audioFile, matchedSegments]);

  const handleDownload = useCallback(() => {
    for (const seg of matchedSegments) {
      if (seg.audioUrl) {
        const a = document.createElement("a");
        a.href = seg.audioUrl;
        a.download = `slide_${seg.slideIndex + 1}.wav`;
        a.click();
      }
      const slide = slides[seg.slideIndex];
      if (slide?.imageUrl) {
        const a = document.createElement("a");
        a.href = slide.imageUrl;
        a.download = `slide_${seg.slideIndex + 1}.png`;
        a.click();
      }
    }
  }, [matchedSegments, slides]);

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b bg-card">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center gap-3">
          <Combine className="h-6 w-6 text-primary" />
          <h1 className="text-lg font-semibold">ReqSplit</h1>
          <span className="text-xs text-muted-foreground">PPTX + Audio Splitter</span>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-4">
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="grid w-full grid-cols-3 mb-4">
            <TabsTrigger value="slides" className="gap-2">
              <FileImage className="h-4 w-4" /> 슬라이드
            </TabsTrigger>
            <TabsTrigger value="audio" className="gap-2">
              <Music className="h-4 w-4" /> 음원
            </TabsTrigger>
            <TabsTrigger value="result" className="gap-2">
              <Combine className="h-4 w-4" /> 결과
            </TabsTrigger>
          </TabsList>

          <TabsContent value="slides">
            <SlidePanel
              slides={slides}
              onSlidesChange={setSlides}
              onFileUploaded={handlePptxUpload}
              isProcessing={isProcessing}
            />
          </TabsContent>

          <TabsContent value="audio">
            <div className="space-y-4">
              <div className="flex items-center gap-4">
                <Button variant="outline" onClick={() => document.getElementById("audio-upload")?.click()} disabled={isTranscribing}>
                  {isTranscribing ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Upload className="h-4 w-4 mr-2" />}
                  {audioFile ? "음원 변경" : "음원 업로드"}
                </Button>
                <input id="audio-upload" type="file" accept="audio/*" className="hidden" onChange={handleAudioUpload} />
                {audioFile && <span className="text-sm text-muted-foreground">{audioFile.name}</span>}
              </div>

              {audioUrl && (
                <Card className="p-4"><audio controls className="w-full" src={audioUrl} /></Card>
              )}

              {transcription.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-sm font-medium">전사 결과 ({transcription.length}개 세그먼트)</h3>
                  <div className="max-h-[calc(100vh-350px)] overflow-y-auto space-y-1">
                    {transcription.map((seg) => (
                      <div key={seg.id} className="flex gap-3 p-2 rounded-lg hover:bg-muted/50 text-sm">
                        <span className="text-muted-foreground font-mono text-xs shrink-0 pt-0.5">
                          {formatTimestamp(seg.start)} - {formatTimestamp(seg.end)}
                        </span>
                        <span>{seg.text}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {slides.length > 0 && transcription.length > 0 && (
                <Button onClick={handleMatch} disabled={isMatching} size="lg">
                  {isMatching ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Combine className="h-4 w-4 mr-2" />}
                  대사 ↔ 타임스탬프 매칭
                </Button>
              )}
            </div>
          </TabsContent>

          <TabsContent value="result">
            <div className="space-y-4">
              {matchedSegments.length === 0 ? (
                <div className="flex flex-col items-center justify-center min-h-[300px] text-muted-foreground">
                  <Combine className="h-12 w-12 mb-3" />
                  <p>먼저 슬라이드와 음원을 업로드하고 매칭을 수행하세요</p>
                </div>
              ) : (
                <>
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-medium">매칭 결과 ({matchedSegments.length}개 세그먼트)</h3>
                    <div className="flex gap-2">
                      {!matchedSegments[0]?.audioUrl && audioFile && (
                        <Button onClick={handleSplitAudio} disabled={isSplitting}>
                          {isSplitting ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Music className="h-4 w-4 mr-2" />}
                          오디오 분할
                        </Button>
                      )}
                      {matchedSegments[0]?.audioUrl && (
                        <Button onClick={handleDownload}>
                          <Download className="h-4 w-4 mr-2" /> 전체 다운로드
                        </Button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {matchedSegments.map((seg, i) => {
                      const slide = slides[seg.slideIndex];
                      return (
                        <Card key={i} className="overflow-hidden">
                          <div className="aspect-video bg-muted relative">
                            {slide?.imageUrl ? (
                              <img src={slide.imageUrl} alt={`Slide ${seg.slideIndex + 1}`} className="w-full h-full object-contain" />
                            ) : (
                              <div className="flex items-center justify-center h-full"><FileImage className="h-8 w-8 text-muted-foreground" /></div>
                            )}
                            <span className="absolute top-2 left-2 text-xs bg-black/60 text-white px-2 py-0.5 rounded">
                              Slide {seg.slideIndex + 1}
                            </span>
                            <span className="absolute top-2 right-2 text-xs bg-black/60 text-white px-2 py-0.5 rounded font-mono">
                              {formatTimestamp(seg.start)} - {formatTimestamp(seg.end)}
                            </span>
                          </div>
                          <div className="p-3 space-y-2">
                            {seg.audioUrl && <audio controls src={seg.audioUrl} className="h-8 w-full" />}
                            <p className="text-xs text-muted-foreground line-clamp-3">{seg.text}</p>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </TabsContent>
        </Tabs>
      </main>
    </div>
  );
}
