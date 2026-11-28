import type {
  AudioQuality,
  MediaFormat,
  MediaQuality,
  QualityOption,
  VideoQuality,
} from "@/types/youtube";

const YOUTUBE_VIDEO_ID_REGEX = /^[a-zA-Z0-9_-]{11}$/;

const ALLOWED_YOUTUBE_HOSTS = new Set([
  "youtube.com",
  "www.youtube.com",
  "m.youtube.com",
  "music.youtube.com",
  "youtu.be",
  "www.youtu.be",
  "youtube-nocookie.com",
  "www.youtube-nocookie.com",
]);

export const AUDIO_QUALITIES: QualityOption[] = [
  {
    value: "128",
    label: "128 kbps",
    description: "Ukuran kecil, cocok untuk hemat kuota",
  },
  {
    value: "192",
    label: "192 kbps",
    description: "Keseimbangan kualitas & ukuran file",
  },
  {
    value: "320",
    label: "320 kbps",
    badge: "HD",
    description: "Kualitas audio tertinggi & jernih",
  },
];

export const VIDEO_QUALITIES: QualityOption[] = [
  {
    value: "360",
    label: "360p",
    description: "Cepat diunduh, cocok untuk mobile",
  },
  {
    value: "720",
    label: "720p",
    badge: "HD",
    description: "Tajam & standar untuk kebanyakan layar",
  },
  {
    value: "1080",
    label: "1080p",
    badge: "Full HD",
    description: "Resolusi tinggi untuk layar besar",
  },
];

export const VALID_AUDIO_QUALITIES = new Set<AudioQuality>(["128", "192", "320"]);
export const VALID_VIDEO_QUALITIES = new Set<VideoQuality>(["360", "720", "1080"]);

export interface ParsedYouTubeUrl {
  valid: boolean;
  videoId: string | null;
  canonicalUrl: string | null;
  isShort: boolean;
  error?: string;
}

/**
 * Strictly validates a YouTube URL (client & server) and extracts the 11-character video ID.
 * Supports youtube.com/watch?v=..., youtu.be/..., youtube.com/shorts/..., /embed/..., /live/...
 */
export function parseYouTubeUrl(rawInput: string): ParsedYouTubeUrl {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      videoId: null,
      canonicalUrl: null,
      isShort: false,
      error: "Masukkan tautan video YouTube terlebih dahulu.",
    };
  }

  if (trimmed.length > 500) {
    return {
      valid: false,
      videoId: null,
      canonicalUrl: null,
      isShort: false,
      error: "URL terlalu panjang atau tidak valid.",
    };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      valid: false,
      videoId: null,
      canonicalUrl: null,
      isShort: false,
      error: "Format URL tidak valid. Pastikan diawali dengan https://",
    };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      valid: false,
      videoId: null,
      canonicalUrl: null,
      isShort: false,
      error: "Protokol URL harus http atau https.",
    };
  }

  const hostname = parsed.hostname.toLowerCase();
  if (!ALLOWED_YOUTUBE_HOSTS.has(hostname)) {
    return {
      valid: false,
      videoId: null,
      canonicalUrl: null,
      isShort: false,
      error: "Hanya tautan dari domain resmi YouTube (youtube.com atau youtu.be) yang didukung.",
    };
  }

  let videoId: string | null = null;
  let isShort = false;
  const pathSegments = parsed.pathname.split("/").filter(Boolean);

  if (hostname === "youtu.be" || hostname === "www.youtu.be") {
    videoId = pathSegments[0] ?? null;
  } else {
    const firstSegment = pathSegments[0]?.toLowerCase();
    if (firstSegment === "watch") {
      videoId = parsed.searchParams.get("v");
    } else if (firstSegment === "shorts") {
      videoId = pathSegments[1] ?? null;
      isShort = true;
    } else if (
      firstSegment === "embed" ||
      firstSegment === "live" ||
      firstSegment === "v"
    ) {
      videoId = pathSegments[1] ?? null;
    } else if (parsed.searchParams.has("v")) {
      videoId = parsed.searchParams.get("v");
    }
  }

  if (!videoId || !YOUTUBE_VIDEO_ID_REGEX.test(videoId)) {
    return {
      valid: false,
      videoId: null,
      canonicalUrl: null,
      isShort: false,
      error:
        "ID video YouTube tidak ditemukan. Gunakan link video, Shorts, atau youtu.be yang valid.",
    };
  }

  const canonicalUrl = isShort
    ? `https://www.youtube.com/shorts/${videoId}`
    : `https://www.youtube.com/watch?v=${videoId}`;

  return {
    valid: true,
    videoId,
    canonicalUrl,
    isShort,
  };
}

export function isValidFormatAndQuality(
  format: string,
  quality: string
): format is MediaFormat {
  if (format === "mp3") {
    return VALID_AUDIO_QUALITIES.has(quality as AudioQuality);
  }
  if (format === "mp4") {
    return VALID_VIDEO_QUALITIES.has(quality as VideoQuality);
  }
  return false;
}

export function getQualityOptions(format: MediaFormat): QualityOption[] {
  return format === "mp3" ? AUDIO_QUALITIES : VIDEO_QUALITIES;
}

export function getDefaultQuality(format: MediaFormat): MediaQuality {
  return format === "mp3" ? "320" : "720";
}

export function formatDuration(totalSeconds: number | null | undefined): string {
  if (
    totalSeconds === null ||
    totalSeconds === undefined ||
    !Number.isFinite(totalSeconds) ||
    totalSeconds <= 0
  ) {
    return "--:--";
  }

  const rounded = Math.floor(totalSeconds);
  const hours = Math.floor(rounded / 3600);
  const minutes = Math.floor((rounded % 3600) / 60);
  const seconds = rounded % 60;

  const pad = (n: number) => n.toString().padStart(2, "0");
  if (hours > 0) {
    return `${hours}:${pad(minutes)}:${pad(seconds)}`;
  }
  return `${minutes}:${pad(seconds)}`;
}

export function sanitizeFilename(title: string, extension: MediaFormat): string {
  const cleaned = title
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[<>:"/\\|?*\x00-\x1F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 90);

  const safeBase = cleaned || "ytconv-media";
  return `${safeBase}.${extension}`;
}
