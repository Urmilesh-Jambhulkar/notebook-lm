export interface Source {
  id: string;
  name: string;
  type: "pdf" | "text" | "url" | "audio" | "video";
  content: string;
  uploadedAt: Date;
  size?: number;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant" | "system";
  content: string;
  timestamp: Date;
  sources?: string[];
}

export interface StudioContent {
  id: string;
  type: "audio-overview" | "mind-map" | "report";
  title: string;
  content: string;
  createdAt: Date;
  sources: string[];
}
