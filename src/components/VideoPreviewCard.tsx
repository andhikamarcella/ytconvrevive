"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Download,
  Film,
  Loader2,
  Music,
  Radio,
  User,
  XCircle,
} from "lucide-react";
import {
  getQualityOptions,
  sanitizeFilename,
} from "@/lib/youtube";
import type {
  ApiErrorResponse,
  MediaFormat,
  MediaQuality,
  VideoMetadata,
} from "@/types/youtube";

interface VideoPreviewCardProps {
  video: VideoMetadata;
  format: MediaFormat;
  quality: MediaQuality;
  onFormatChange: (format: MediaFormat) => void;
  onQualityChange: (quality: MediaQuality) => void;
}

type DownloadStatus = "idle" | "preparing" | "downloading" | "success" | "error";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function parseFilenameFromHeader(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const utf8Match = headerValue.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1]);
    } catch {
      return utf8Match[1];
    }
  }
  const plainMatch = headerValue.match(/filename="?([^";]+)"?/i);
  return plainMatch?.[1] ?? null;
}

export function VideoPreviewCard({
  video,
  format,
  quality,
  onFormatChange,
  onQualityChange,
}: VideoPreviewCardProps) {
  const [status, setStatus] = useState<DownloadStatus>("idle");
  const [progress, setProgress] = useState<number | null>(null);
  const [downloadedBytes, setDownloadedBytes] = useState(0);
  const [totalBytes, setTotalBytes] = useState<number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const qualityOptions = getQualityOptions(format);

  useEffect(() => {
    setStatus("idle");
    setProgress(null);
    setDownloadedBytes(0);
    setTotalBytes(null);
    setErrorMessage(null);
    return () => {
      abortControllerRef.current?.abort();
    };
  }, [video.videoId]);

  const handleCancel = () => {
    abortControllerRef.current?.abort();
    abortControllerRef.current = null;
    setStatus("idle");
    setProgress(null);
    setDownloadedBytes(0);
  };

  const handleDownload = async () => {
    if (video.isLive) {
      setStatus("error");
      setErrorMessage(
        "Siaran langsung (Live Stream) yang sedang berjalan belum didukung untuk diunduh."
      );
      return;
    }

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setStatus("preparing");
    setProgress(null);
    setDownloadedBytes(0);
    setTotalBytes(null);
    setErrorMessage(null);

    try {
      const apiBase = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
      const params = new URLSearchParams({
        url: video.canonicalUrl,
        format,
        quality,
        title: video.title,
      });

      const response = await fetch(`${apiBase}/api/download?${params.toString()}`, {
        method: "GET",
        signal: controller.signal,
      });

      if (!response.ok) {
        const errPayload = (await response.json().catch(() => null)) as
          | ApiErrorResponse
          | null;
        throw new Error(
          errPayload?.error ||
            `Gagal memproses unduhan (status ${response.status}).`
        );
      }

      const contentLengthHeader = response.headers.get("content-length");
      const parsedTotal = contentLengthHeader ? Number(contentLengthHeader) : null;
      const validTotal =
        parsedTotal && Number.isFinite(parsedTotal) && parsedTotal > 0
          ? parsedTotal
          : null;
      setTotalBytes(validTotal);

      const filename =
        parseFilenameFromHeader(response.headers.get("content-disposition")) ||
        sanitizeFilename(video.title, format);

      if (!response.body) {
        const blob = await response.blob();
        triggerBrowserDownload(blob, filename);
        setStatus("success");
        setProgress(100);
        return;
      }

      setStatus("downloading");
      const reader = response.body.getReader();
      const chunks: BlobPart[] = [];
      let received = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          received += value.byteLength;
          setDownloadedBytes(received);
          if (validTotal) {
            setProgress(Math.min(100, Math.round((received / validTotal) * 100)));
          }
        }
      }

      const mimeType =
        response.headers.get("content-type") ||
        (format === "mp3" ? "audio/mpeg" : "video/mp4");
      const blob = new Blob(chunks, { type: mimeType });
      triggerBrowserDownload(blob, filename);

      setProgress(100);
      setStatus("success");
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        setStatus("idle");
        return;
      }
      setStatus("error");
      setErrorMessage(
        err instanceof Error
          ? err.message
          : "Terjadi kesalahan jaringan saat mengunduh."
      );
    } finally {
      abortControllerRef.current = null;
    }
  };

  const isBusy = status === "preparing" || status === "downloading";

  return (
    <div className="mt-6 overflow-hidden rounded-3xl border border-zinc-200 bg-white shadow-xl shadow-zinc-200/50 transition-all dark:border-zinc-800 dark:bg-zinc-900/90 dark:shadow-black/30">
      <div className="grid gap-5 p-4 sm:p-6 md:grid-cols-[280px_1fr] md:items-center">
        {/* Thumbnail */}
        <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-zinc-200 dark:bg-zinc-800">
          <Image
            src={video.thumbnailUrl}
            alt={video.title}
            fill
            sizes="(max-width: 768px) 100vw, 280px"
            className="object-cover"
            unoptimized
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />

          <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
            {video.isShort ? (
              <span className="inline-flex items-center gap-1 rounded-lg bg-rose-600/95 px-2 py-0.5 text-[11px] font-semibold text-white backdrop-blur-sm">
                Shorts
              </span>
            ) : (
              <span />
            )}

            <span className="inline-flex items-center gap-1 rounded-lg bg-black/75 px-2 py-0.5 font-mono text-xs font-medium text-white backdrop-blur-sm">
              {video.isLive ? (
                <>
                  <Radio className="h-3 w-3 text-rose-400" />
                  LIVE
                </>
              ) : (
                <>
                  <Clock className="h-3 w-3 text-zinc-300" />
                  {video.durationFormatted}
                </>
              )}
            </span>
          </div>
        </div>

        {/* Metadata & Controls */}
        <div className="flex min-w-0 flex-col justify-between gap-4">
          <div>
            <h3 className="line-clamp-2 text-base font-bold leading-snug text-zinc-900 dark:text-white sm:text-lg">
              {video.title}
            </h3>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-zinc-600 dark:text-zinc-400 sm:text-sm">
              <span className="inline-flex items-center gap-1.5 font-medium text-zinc-700 dark:text-zinc-300">
                <User className="h-3.5 w-3.5 text-rose-500" />
                {video.channelName}
              </span>
              <span className="text-zinc-300 dark:text-zinc-700">•</span>
              <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                ID: {video.videoId}
              </span>
            </div>
          </div>

          {/* Inline Format & Quality Selector */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <div className="flex rounded-xl border border-zinc-200 bg-zinc-50 p-1 dark:border-zinc-800 dark:bg-zinc-950/70">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onFormatChange("mp3")}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                  format === "mp3"
                    ? "bg-white text-rose-600 shadow-sm dark:bg-zinc-800 dark:text-rose-400"
                    : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                }`}
              >
                <Music className="h-3.5 w-3.5" />
                MP3
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => onFormatChange("mp4")}
                className={`flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                  format === "mp4"
                    ? "bg-white text-rose-600 shadow-sm dark:bg-zinc-800 dark:text-rose-400"
                    : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200"
                }`}
              >
                <Film className="h-3.5 w-3.5" />
                MP4
              </button>
            </div>

            <select
              aria-label="Pilih kualitas"
              disabled={isBusy}
              value={quality}
              onChange={(e) => onQualityChange(e.target.value as MediaQuality)}
              className="h-11 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-800 outline-none transition focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 disabled:opacity-60 dark:border-zinc-800 dark:bg-zinc-950/70 dark:text-zinc-100 sm:text-sm"
            >
              {qualityOptions.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                  {opt.badge ? ` (${opt.badge})` : ""}
                </option>
              ))}
            </select>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <button
              type="button"
              onClick={handleDownload}
              disabled={isBusy || video.isLive}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-rose-500 to-red-600 px-5 py-3 text-sm font-semibold text-white shadow-lg shadow-rose-500/25 transition hover:from-rose-600 hover:to-red-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isBusy ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  {status === "preparing"
                    ? "Menyiapkan stream..."
                    : "Mengunduh stream..."}
                </>
              ) : (
                <>
                  <Download className="h-4 w-4" />
                  Unduh {format.toUpperCase()} ({quality}
                  {format === "mp3" ? " kbps" : "p"})
                </>
              )}
            </button>

            {isBusy && (
              <button
                type="button"
                onClick={handleCancel}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
              >
                <XCircle className="h-4 w-4" />
                Batal
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Progress / Status Bar */}
      {(isBusy || status === "success" || status === "error") && (
        <div className="border-t border-zinc-100 bg-zinc-50/80 px-4 py-3.5 dark:border-zinc-800 dark:bg-zinc-950/60 sm:px-6">
          {isBusy && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-600 dark:text-zinc-300">
                <span>
                  {status === "preparing"
                    ? "Menghubungkan ke stream konverter..."
                    : "Mengalirkan media langsung ke browser..."}
                </span>
                <span className="font-mono">
                  {progress !== null
                    ? `${progress}% (${formatBytes(downloadedBytes)}${
                        totalBytes ? ` / ${formatBytes(totalBytes)}` : ""
                      })`
                    : downloadedBytes > 0
                      ? formatBytes(downloadedBytes)
                      : "Memulai..."}
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-800">
                {progress !== null ? (
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-rose-500 to-red-500 transition-all duration-200"
                    style={{ width: `${progress}%` }}
                  />
                ) : (
                  <div className="h-full w-1/2 animate-pulse rounded-full bg-gradient-to-r from-rose-500 to-red-500" />
                )}
              </div>
            </div>
          )}

          {status === "success" && (
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-400 sm:text-sm">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Konversi selesai! File{" "}
                <strong className="font-semibold">
                  {format.toUpperCase()}
                </strong>{" "}
                telah mulai disimpan ke perangkat Anda.
              </span>
            </div>
          )}

          {status === "error" && errorMessage && (
            <div className="flex items-start gap-2.5 text-xs text-rose-700 dark:text-rose-400 sm:text-sm">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function triggerBrowserDownload(blob: Blob, filename: string) {
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
