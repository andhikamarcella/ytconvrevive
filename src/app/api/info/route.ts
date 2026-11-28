import { NextRequest, NextResponse } from "next/server";
import { ConverterError, fetchYouTubeMetadata } from "@/lib/converter";
import {
  buildRateLimitHeaders,
  checkRateLimit,
  getClientIp,
} from "@/lib/rate-limit";
import { parseYouTubeUrl } from "@/lib/youtube";
import type { ApiErrorResponse } from "@/types/youtube";

export const dynamic = "force-dynamic";

function jsonError(
  body: ApiErrorResponse,
  status: number,
  headers?: HeadersInit
) {
  return NextResponse.json(body, { status, headers });
}

async function handleInfoRequest(request: NextRequest, rawUrl: string | null) {
  const ip = getClientIp(request);
  const rateLimit = checkRateLimit(`info:${ip}`);
  const rlHeaders = buildRateLimitHeaders(rateLimit);

  if (!rateLimit.allowed) {
    return jsonError(
      {
        error: `Terlalu banyak permintaan. Coba lagi dalam ${rateLimit.retryAfterSeconds} detik.`,
        code: "RATE_LIMITED",
        retryAfter: rateLimit.retryAfterSeconds,
      },
      429,
      rlHeaders
    );
  }

  const parsed = parseYouTubeUrl(rawUrl ?? "");
  if (!parsed.valid || !parsed.videoId || !parsed.canonicalUrl) {
    return jsonError(
      {
        error: parsed.error || "URL YouTube tidak valid.",
        code: "INVALID_URL",
      },
      400,
      rlHeaders
    );
  }

  try {
    const metadata = await fetchYouTubeMetadata(
      parsed.videoId,
      parsed.canonicalUrl,
      parsed.isShort
    );
    return NextResponse.json(metadata, { status: 200, headers: rlHeaders });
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
        error: "Terjadi kesalahan saat mengambil metadata video.",
        code: "UPSTREAM_ERROR",
      },
      502,
      rlHeaders
    );
  }
}

export async function GET(request: NextRequest) {
  const url = request.nextUrl.searchParams.get("url");
  return handleInfoRequest(request, url);
}

export async function POST(request: NextRequest) {
  let body: { url?: string } | null = null;
  try {
    body = (await request.json()) as { url?: string };
  } catch {
    return jsonError(
      { error: "Payload JSON tidak valid.", code: "INVALID_REQUEST" },
      400
    );
  }
  return handleInfoRequest(request, body?.url ?? null);
}
