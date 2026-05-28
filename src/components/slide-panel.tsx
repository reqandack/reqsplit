"use client";

import { useCallback, useState, useRef } from "react";
import { Upload, Loader2, ImageIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Card } from "@/components/ui/card";
import type { SlideData } from "@/lib/types";

interface SlidePanelProps {
  slides: SlideData[];
  onSlidesChange: (slides: SlideData[]) => void;
  onFileUploaded: (file: File) => void;
  isProcessing: boolean;
}

export default function SlidePanel({
  slides,
  onSlidesChange,
  onFileUploaded,
  isProcessing,
}: SlidePanelProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [currentIndex, setCurrentIndex] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFiles = useCallback(
    (files: FileList | null) => {
      if (!files || files.length === 0) return;
      const file = files[0];
      if (
        file.name.endsWith(".pptx") ||
        file.name.endsWith(".ppt")
      ) {
        onFileUploaded(file);
      }
    },
    [onFileUploaded]
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setIsDragging(false);
      handleFiles(e.dataTransfer.files);
    },
    [handleFiles]
  );

  const updateScript = useCallback(
    (index: number, script: string) => {
      const updated = [...slides];
      updated[index] = { ...updated[index], script };
      onSlidesChange(updated);
    },
    [slides, onSlidesChange]
  );

  if (slides.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full min-h-[500px]">
        <div
          className={`w-full max-w-xl border-2 border-dashed rounded-xl p-12 text-center transition-colors ${
            isDragging
              ? "border-primary bg-primary/5"
              : "border-muted-foreground/25 hover:border-primary/50"
          }`}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pptx,.ppt"
            className="hidden"
            onChange={(e) => handleFiles(e.target.files)}
          />
          <div className="flex flex-col items-center gap-4">
            {isProcessing ? (
              <Loader2 className="h-12 w-12 text-muted-foreground animate-spin" />
            ) : (
              <Upload className="h-12 w-12 text-muted-foreground" />
            )}
            <div>
              <p className="text-lg font-medium">
                {isProcessing ? "슬라이드 변환 중..." : "PPTX 파일을 드래그하세요"}
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                .pptx, .ppt 파일 지원
              </p>
            </div>
            {!isProcessing && (
              <Button
                variant="outline"
                onClick={() => fileInputRef.current?.click()}
              >
                파일 선택
              </Button>
            )}
          </div>
        </div>
      </div>
    );
  }

  const slide = slides[currentIndex];

  return (
    <div className="flex gap-4 h-full">
      {/* Slide thumbnail list */}
      <div className="w-32 shrink-0 space-y-2 overflow-y-auto max-h-[calc(100vh-220px)] pr-1">
        {slides.map((s, i) => (
          <button
            key={i}
            onClick={() => setCurrentIndex(i)}
            className={`w-full rounded-lg border-2 overflow-hidden transition-all ${
              i === currentIndex
                ? "border-primary ring-2 ring-primary/20"
                : "border-transparent hover:border-muted-foreground/25"
            }`}
          >
            <div className="relative aspect-video bg-muted">
              {s.imageUrl ? (
                <img
                  src={s.imageUrl}
                  alt={`Slide ${i + 1}`}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="flex items-center justify-center h-full">
                  <ImageIcon className="h-6 w-6 text-muted-foreground" />
                </div>
              )}
              <span className="absolute bottom-0.5 right-1 text-[10px] bg-black/60 text-white px-1 rounded">
                {i + 1}
              </span>
            </div>
          </button>
        ))}
      </div>

      {/* Main slide view + script editor */}
      <div className="flex-1 flex gap-4">
        {/* Slide preview */}
        <div className="flex-1 flex flex-col">
          <Card className="flex-1 flex items-center justify-center bg-muted/30 p-4">
            {slide?.imageUrl ? (
              <img
                src={slide.imageUrl}
                alt={`Slide ${currentIndex + 1}`}
                className="max-w-full max-h-[calc(100vh-300px)] object-contain rounded"
              />
            ) : (
              <div className="flex flex-col items-center gap-2 text-muted-foreground">
                <ImageIcon className="h-16 w-16" />
                <p>슬라이드 {currentIndex + 1}</p>
                <p className="text-xs">이미지를 추출할 수 없습니다</p>
              </div>
            )}
          </Card>
          <div className="flex items-center justify-center gap-4 mt-3">
            <Button
              variant="outline"
              size="icon"
              onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
              disabled={currentIndex === 0}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="text-sm text-muted-foreground min-w-[80px] text-center">
              {currentIndex + 1} / {slides.length}
            </span>
            <Button
              variant="outline"
              size="icon"
              onClick={() =>
                setCurrentIndex(Math.min(slides.length - 1, currentIndex + 1))
              }
              disabled={currentIndex === slides.length - 1}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Script textarea */}
        <div className="w-72 shrink-0 flex flex-col">
          <div className="text-sm font-medium mb-2">
            대사 입력 - 슬라이드 {currentIndex + 1}
          </div>
          <Textarea
            value={slide?.script || ""}
            onChange={(e) => updateScript(currentIndex, e.target.value)}
            placeholder="이 슬라이드에 해당하는 대사를 입력하세요..."
            className="flex-1 min-h-[calc(100vh-300px)] resize-none text-sm"
          />
        </div>
      </div>
    </div>
  );
}
