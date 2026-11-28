export type MediaFormat = "mp3" | "mp4";

export type AudioQuality = "128" | "192" | "320";
export type VideoQuality = "360" | "720" | "1080";
export type MediaQuality = AudioQuality | VideoQuality;

export interface QualityOption {
  value: MediaQuality;
  label: string;
  badge?: string;
  description: string;
}

export interface VideoMetadata {
  videoId: string;
  url: string;
  canonicalUrl: string;
  title: string;
  channelName: string;
  durationSeconds: number | null;
  durationFormatted: string;
  thumbnailUrl: string;
  isShort: boolean;
  isLive: boolean;
}

export interface ApiErrorResponse {
  error: string;
  code:
    | "INVALID_URL"
    | "INVALID_REQUEST"
    | "RATE_LIMITED"
    | "VIDEO_UNAVAILABLE"
    | "VIDEO_RESTRICTED"
    | "LIVE_STREAM_UNSUPPORTED"
    | "CONVERTER_NOT_CONFIGURED"
    | "UPSTREAM_ERROR"
    | "TIMEOUT";
  details?: string;
  retryAfter?: number;
}
