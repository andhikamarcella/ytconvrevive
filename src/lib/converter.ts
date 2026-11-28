import type { MediaFormat, MediaQuality, VideoMetadata } from "@/types/youtube";
import { formatDuration, sanitizeFilename } from "@/lib/youtube";

export class ConverterError extends Error {
  readonly code:
    | "VIDEO_UNAVAILABLE"
    | "VIDEO_RESTRICTED"
    | "LIVE_STREAM_UNSUPPORTED"
    | "CONVERTER_NOT_CONFIGURED"
    | "UPSTREAM_ERROR"
    | "TIMEOUT";
  readonly status: number;

  constructor(
    message: string,
    code: ConverterError["code"],
    status = 502
  ) {
    super(message);
    this.name = "ConverterError";
    this.code = code;
    this.status = status;
  }
}

const REQUEST_TIMEOUT_MS = 7500;

/**
 * Fetches YouTube metadata cleanly in a serverless environment (no yt-dlp/ffmpeg binary, no disk writes).
 * Combines YouTube watch metadata + oEmbed fallback, or delegates to custom worker if configured.
 */
export async function fetchYouTubeMetadata(
  videoId: string,
  canonicalUrl: string,
  isShort: boolean
): Promise<VideoMetadata> {
  const converterUrl = process.env.CONVERTER_API_URL?.trim();
  const provider = (process.env.CONVERTER_PROVIDER || "cobalt").toLowerCase();

  // Optional: If using a custom yt-dlp worker that exposes GET /info?url=...
  if (converterUrl && provider === "custom") {
    try {
      const headers: Record<string, string> = { Accept: "application/json" };
      if (process.env.CONVERTER_API_KEY) {
        headers.Authorization = `Bearer ${process.env.CONVERTER_API_KEY}`;
      }

      const infoUrl = new URL("/info", converterUrl);
      infoUrl.searchParams.set("url", canonicalUrl);

      const res = await fetch(infoUrl.toString(), {
        headers,
        cache: "no-store",
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });

      if (res.ok) {
        const data = (await res.json()) as Partial<{
          title: string;
          channelName: string;
          author: string;
          durationSeconds: number;
          duration: number;
          thumbnailUrl: string;
          thumbnail: string;
          isLive: boolean;
        }>;

        const durationSeconds = data.durationSeconds ?? data.duration ?? null;
        return {
          videoId,
          url: canonicalUrl,
          canonicalUrl,
          title: data.title || "Video YouTube",
          channelName: data.channelName || data.author || "YouTube Channel",
          durationSeconds,
          durationFormatted: formatDuration(durationSeconds),
          thumbnailUrl:
            data.thumbnailUrl ||
            data.thumbnail ||
            `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          isShort,
          isLive: Boolean(data.isLive),
        };
      }
    } catch {
      // Fall through to direct YouTube metadata lookup
    }
  }

  // Parallel serverless-safe lookup: oEmbed + watch HTML player details
  const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
    canonicalUrl
  )}&format=json`;
  const watchUrl = `https://www.youtube.com/watch?v=${videoId}&hl=id`;

  const [oembedResult, watchResult] = await Promise.allSettled([
    fetch(oembedUrl, {
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }),
    fetch(watchUrl, {
      cache: "no-store",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36",
        "Accept-Language": "id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7",
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }),
  ]);

  let title: string | null = null;
  let channelName: string | null = null;
  let thumbnailUrl = `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`;
  let durationSeconds: number | null = null;
  let isLive = false;

  if (oembedResult.status === "fulfilled") {
    const res = oembedResult.value;
    if (res.ok) {
      const oembed = (await res.json()) as {
        title?: string;
        author_name?: string;
        thumbnail_url?: string;
      };
      title = oembed.title ?? null;
      channelName = oembed.author_name ?? null;
      if (oembed.thumbnail_url) {
        thumbnailUrl = oembed.thumbnail_url;
      }
    } else if (res.status === 401 || res.status === 403) {
      throw new ConverterError(
        "Video ini bersifat privat, dibatasi usia, atau tidak diizinkan untuk disematkan.",
        "VIDEO_RESTRICTED",
        403
      );
    } else if (res.status === 404 || res.status === 400) {
      throw new ConverterError(
        "Video tidak ditemukan atau telah dihapus oleh pemiliknya.",
        "VIDEO_UNAVAILABLE",
        404
      );
    }
  }

  if (watchResult.status === "fulfilled" && watchResult.value.ok) {
    const html = await watchResult.value.text();

    // Check playability status inside ytInitialPlayerResponse
    const statusMatch = html.match(/"playabilityStatus":\{"status":"([^"]+)"(?:,"reason":"([^"]+)")?/);
    const playability = statusMatch?.[1];
    const reason = statusMatch?.[2];

    if (playability === "LOGIN_REQUIRED") {
      throw new ConverterError(
        reason || "Video memerlukan login atau dibatasi usia oleh YouTube.",
        "VIDEO_RESTRICTED",
        403
      );
    }

    if (playability === "ERROR" || playability === "UNPLAYABLE") {
      throw new ConverterError(
        reason || "Video tidak tersedia atau dibatasi di wilayah server.",
        "VIDEO_UNAVAILABLE",
        404
      );
    }

    if (!title) {
      const titleMatch =
        html.match(/"videoDetails":\{.*?"title":"((?:\\.|[^"\\])*)"/) ||
        html.match(/<meta name="title" content="([^"]+)"/);
      if (titleMatch?.[1]) {
        title = decodeJsonString(titleMatch[1]);
      }
    }

    if (!channelName) {
      const authorMatch = html.match(/"author":"((?:\\.|[^"\\])*)"/);
      if (authorMatch?.[1]) {
        channelName = decodeJsonString(authorMatch[1]);
      }
    }

    const durationMatch = html.match(/"lengthSeconds":"(\d+)"/);
    if (durationMatch?.[1]) {
      durationSeconds = Number(durationMatch[1]);
    }

    const liveMatch = html.match(/"isLiveContent":(true|false)/);
    if (liveMatch?.[1] === "true" && (!durationSeconds || durationSeconds === 0)) {
      isLive = true;
    }
  }

  if (!title) {
    throw new ConverterError(
      "Gagal mengambil informasi video. Pastikan link YouTube valid dan video bersifat publik.",
      "VIDEO_UNAVAILABLE",
      404
    );
  }

  return {
    videoId,
    url: canonicalUrl,
    canonicalUrl,
    title,
    channelName: channelName || "YouTube Channel",
    durationSeconds,
    durationFormatted: isLive ? "LIVE" : formatDuration(durationSeconds),
    thumbnailUrl,
    isShort,
    isLive,
  };
}

function decodeJsonString(raw: string): string {
  try {
    return JSON.parse(`"${raw}"`) as string;
  } catch {
    return raw;
  }
}

export interface StreamDownloadParams {
  canonicalUrl: string;
  format: MediaFormat;
  quality: MediaQuality;
  title?: string;
}

export interface StreamDownloadResult {
  stream: ReadableStream<Uint8Array>;
  contentType: string;
  contentLength: string | null;
  filename: string;
}

/**
 * Streams converted media from a modular external converter backend (Cobalt API or custom yt-dlp worker)
 * directly through a Web ReadableStream without touching local disk.
 */
export async function createConversionStream(
  params: StreamDownloadParams
): Promise<StreamDownloadResult> {
  const converterBaseUrl = (
    process.env.CONVERTER_API_URL ||
    process.env.COBALT_API_URL ||
    ""
  ).trim();

  if (!converterBaseUrl) {
    throw new ConverterError(
      "Backend konverter belum dikonfigurasi. Atur CONVERTER_API_URL pada environment variables untuk mengaktifkan streaming unduhan.",
      "CONVERTER_NOT_CONFIGURED",
      503
    );
  }

  const provider = (process.env.CONVERTER_PROVIDER || "cobalt").toLowerCase();
  const apiKey = process.env.CONVERTER_API_KEY?.trim();
  const fallbackFilename = sanitizeFilename(
    params.title || "ytconv-media",
    params.format
  );

  if (provider === "custom") {
    return streamFromCustomWorker({
      converterBaseUrl,
      apiKey,
      fallbackFilename,
      ...params,
    });
  }

  return streamFromCobaltApi({
    converterBaseUrl,
    apiKey,
    fallbackFilename,
    ...params,
  });
}

async function streamFromCobaltApi({
  converterBaseUrl,
  apiKey,
  canonicalUrl,
  format,
  quality,
  fallbackFilename,
}: StreamDownloadParams & {
  converterBaseUrl: string;
  apiKey?: string;
  fallbackFilename: string;
}): Promise<StreamDownloadResult> {
  const headers: Record<string, string> = {
    Accept: "application/json",
    "Content-Type": "application/json",
  };

  if (apiKey) {
    headers.Authorization = `Api-Key ${apiKey}`;
  }

  const payload =
    format === "mp3"
      ? {
          url: canonicalUrl,
          downloadMode: "audio",
          audioFormat: "mp3",
          audioBitrate: quality,
          filenameStyle: "pretty",
        }
      : {
          url: canonicalUrl,
          downloadMode: "auto",
          videoQuality: quality,
          youtubeVideoCodec: "h264",
          filenameStyle: "pretty",
        };

  let cobaltRes: Response;
  try {
    cobaltRes = await fetch(converterBaseUrl, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new ConverterError(
        "Server konverter membutuhkan waktu terlalu lama. Silakan coba lagi.",
        "TIMEOUT",
        504
      );
    }
    throw new ConverterError(
      "Tidak dapat terhubung ke layanan konverter eksternal.",
      "UPSTREAM_ERROR",
      502
    );
  }

  const cobaltJson = (await cobaltRes.json().catch(() => null)) as {
    status?: string;
    url?: string;
    filename?: string;
    error?: { code?: string };
  } | null;

  if (!cobaltRes.ok || !cobaltJson || cobaltJson.status === "error") {
    const errorCode = cobaltJson?.error?.code || "";
    if (errorCode.includes("unavailable") || errorCode.includes("private")) {
      throw new ConverterError(
        "Video tidak tersedia, privat, atau dibatasi untuk dikonversi.",
        "VIDEO_RESTRICTED",
        403
      );
    }
    throw new ConverterError(
      "Gagal memproses permintaan konversi dari backend.",
      "UPSTREAM_ERROR",
      502
    );
  }

  const streamUrl = cobaltJson.url;
  if (!streamUrl) {
    throw new ConverterError(
      "Backend konverter tidak mengembalikan URL stream yang valid.",
      "UPSTREAM_ERROR",
      502
    );
  }

  const mediaRes = await fetch(streamUrl, {
    cache: "no-store",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!mediaRes.ok || !mediaRes.body) {
    throw new ConverterError(
      "Gagal memulai aliran (stream) file media dari upstream.",
      "UPSTREAM_ERROR",
      502
    );
  }

  return {
    stream: mediaRes.body,
    contentType:
      mediaRes.headers.get("content-type") ||
      (format === "mp3" ? "audio/mpeg" : "video/mp4"),
    contentLength: mediaRes.headers.get("content-length"),
    filename: cobaltJson.filename || fallbackFilename,
  };
}

async function streamFromCustomWorker({
  converterBaseUrl,
  apiKey,
  canonicalUrl,
  format,
  quality,
  fallbackFilename,
}: StreamDownloadParams & {
  converterBaseUrl: string;
  apiKey?: string;
  fallbackFilename: string;
}): Promise<StreamDownloadResult> {
  const endpoint = new URL("/download", converterBaseUrl);
  endpoint.searchParams.set("url", canonicalUrl);
  endpoint.searchParams.set("format", format);
  endpoint.searchParams.set("quality", quality);

  const headers: Record<string, string> = {};
  if (apiKey) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  let workerRes: Response;
  try {
    workerRes = await fetch(endpoint.toString(), {
      method: "GET",
      headers,
      cache: "no-store",
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new ConverterError(
        "Worker konversi tidak merespons tepat waktu.",
        "TIMEOUT",
        504
      );
    }
    throw new ConverterError(
      "Gagal menghubungi worker konversi eksternal.",
      "UPSTREAM_ERROR",
      502
    );
  }

  if (!workerRes.ok || !workerRes.body) {
    throw new ConverterError(
      `Worker konversi mengembalikan status ${workerRes.status}.`,
      "UPSTREAM_ERROR",
      workerRes.status >= 400 && workerRes.status < 500 ? workerRes.status : 502
    );
  }

  return {
    stream: workerRes.body,
    contentType:
      workerRes.headers.get("content-type") ||
      (format === "mp3" ? "audio/mpeg" : "video/mp4"),
    contentLength: workerRes.headers.get("content-length"),
    filename: fallbackFilename,
  };
}
