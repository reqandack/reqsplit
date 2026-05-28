export interface SlideData {
  index: number;
  imageUrl: string;
  script: string;
}

export interface TranscriptionSegment {
  id: number;
  start: number;
  end: number;
  text: string;
}

export interface MatchedSegment {
  slideIndex: number;
  start: number;
  end: number;
  text: string;
  audioUrl?: string;
}

export interface AppState {
  slides: SlideData[];
  audioFile: File | null;
  audioUrl: string | null;
  transcription: TranscriptionSegment[];
  matchedSegments: MatchedSegment[];
  isProcessing: boolean;
  activeTab: string;
}
