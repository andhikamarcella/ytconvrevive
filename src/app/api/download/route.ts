import { NextRequest, NextResponse } from "next/server";
import { ConverterError, createConversionStream } from "@/lib/converter";
import {
  buildRateLimitHeaders,
  checkRateLimit,
  getClientIp,
} from "@/lib/rate-limit";
import {
  getDefaultQuality,
  isValidFormatAndQuality,
  parseYouTubeUrl,
} from "@/lib/youtube";
import type { ApiErrorResponse, MediaFormat, MediaQuality } from "@/types/youtube";

export const dynamic = "force-dynamic";

function jsonError(
  body: ApiErrorResponse,
  status: number,
  headers?: HeadersInit
) {
  return NextResponse.json(body, { status, headers });
}

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`download:${ip}`, { maxRequests: 10 });
  const rlHeaders = buildRateLimitHeaders(rateLimit);

  if (!rateLimit.allowed) {
    return jsonError(
      {
        error: `Batas unduhan tercapai. Tunggu ${rateLimit.retryAfterSeconds} detik sebelum mencoba lagi.`,
        code: "RATE_LIMITED",
        retryAfter: rateLimit.retryAfterSeconds,
      },
      429,
      rlHeaders
    );
  }

  const searchParams = request.nextUrl.searchParams;
  const rawUrl = searchParams.get("url") ?? "";
  const formatParam = (searchParams.get("format") ?? "mp3").toLowerCase();
  const qualityParam =
    searchParams.get("quality") ??
    getDefaultQuality(formatParam === "mp4" ? "mp4" : "mp3");
  const titleParam = searchParams.get("title") ?? undefined;

  const parsed = parseYouTubeUrl(rawUrl);
  if (!parsed.valid || !parsed.canonicalUrl) {
    return jsonError(
      {
        error: parsed.error || "URL YouTube tidak valid.",
        code: "INVALID_URL",
      },
      400,
      rlHeaders
    );
  }

  if (!isValidFormatAndQuality(formatParam, qualityParam)) {
    return jsonError(
      {
        error:
          "Kombinasi format atau kualitas tidak didukung. Gunakan MP3 (128/192/320) atau MP4 (360/720/1080).",
        code: "INVALID_REQUEST",
      },
      400,
      rlHeaders
    );
  }

  const format = formatParam as MediaFormat;
  const quality = qualityParam as MediaQuality;

  try {
    const result = await createConversionStream({
      canonicalUrl: parsed.canonicalUrl,
      format,
      quality,
      title: titleParam,
    });

    const responseHeaders = new Headers(rlHeaders);
    responseHeaders.set("Content-Type", result.contentType);
    responseHeaders.set(
      "Content-Disposition",
      `attachment; filename*=UTF-8''${encodeURIComponent(result.filename)}`
    );
    responseHeaders.set("Cache-Control", "no-store, no-cache, must-revalidate");
    responseHeaders.set("X-Content-Type-Options", "nosniff");

    if (result.contentLength) {
      responseHeaders.set("Content-Length", result.contentLength);
    }

    // Stream directly to client using Web ReadableStream (zero local disk usage)
    return new Response(result.stream, {
      status: 200,
      headers: responseHeaders,
    });
  } catch (err) {
    if (err instanceof ConverterError) {
      return jsonError(
        { error: err.message, code: err.code },
        err.status,
        rlHeaders
      );
    }

    return jsonError(
      {
        error: "Terjadi kesalahan saat memulai stream unduhan.",
        code: "UPSTREAM_ERROR",
      },
      502,
      rlHeaders
    );
  }
}
