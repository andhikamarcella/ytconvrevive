"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  AlertTriangle,
  ArrowRight,
  ClipboardPaste,
  Link2,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import {
  getDefaultQuality,
  getQualityOptions,
  parseYouTubeUrl,
} from "@/lib/youtube";
import type {
  ApiErrorResponse,
  MediaFormat,
  MediaQuality,
  VideoMetadata,
} from "@/types/youtube";
import { VideoPreviewCard } from "./VideoPreviewCard";

export function ConverterHero() {
  const [urlInput, setUrlInput] = useState("");
  const [format, setFormat] = useState<MediaFormat>("mp3");
  const [quality, setQuality] = useState<MediaQuality>("320");
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [video, setVideo] = useState<VideoMetadata | null>(null);
  const [pasteFeedback, setPasteFeedback] = useState<string | null>(null);

  const lastFetchedIdRef = useRef<string | null>(null);
  const infoAbortRef = useRef<AbortController | null>(null);

  const fetchVideoInfo = useCallback(async (rawUrl: string) => {
    const parsed = parseYouTubeUrl(rawUrl);
    if (!parsed.valid || !parsed.videoId || !parsed.canonicalUrl) {
      setVideo(null);
      lastFetchedIdRef.current = null;
      setError(parsed.error || "URL YouTube tidak valid.");
      return;
    }

    if (lastFetchedIdRef.current === parsed.videoId && !error) {
      return;
    }

    infoAbortRef.current?.abort();
    const controller = new AbortController();
    infoAbortRef.current = controller;

    setLoadingInfo(true);
    setError(null);

    try {
      const apiBase = (process.env.NEXT_PUBLIC_API_URL || "").replace(/\/$/, "");
      const res = await fetch(
        `${apiBase}/api/info?url=${encodeURIComponent(parsed.canonicalUrl)}`,
        {
          method: "GET",
          signal: controller.signal,
        }
      );

      const data = (await res.json().catch(() => null)) as
        | VideoMetadata
        | ApiErrorResponse
        | null;

      if (!res.ok || !data || "error" in data) {
        const msg =
          data && "error" in data
            ? data.error
            : "Gagal mengambil informasi video YouTube.";
        setVideo(null);
        lastFetchedIdRef.current = null;
        setError(msg);
        return;
      }

      lastFetchedIdRef.current = data.videoId;
      setVideo(data);
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        return;
      }
      setVideo(null);
      lastFetchedIdRef.current = null;
      setError("Koneksi terputus saat mengambil metadata video. Coba lagi.");
    } finally {
      setLoadingInfo(false);
    }
  }, [error]);

  // Auto-preview metadata when a valid YouTube URL is entered or pasted
  useEffect(() => {
    const trimmed = urlInput.trim();
    if (!trimmed) {
      setError(null);
      setVideo(null);
      lastFetchedIdRef.current = null;
      return;
    }

    const parsed = parseYouTubeUrl(trimmed);
    if (!parsed.valid || !parsed.videoId) {
      return;
    }

    if (lastFetchedIdRef.current === parsed.videoId) {
      return;
    }

    const timer = setTimeout(() => {
      void fetchVideoInfo(trimmed);
    }, 350);

    return () => clearTimeout(timer);
  }, [urlInput, fetchVideoInfo]);

  const handleFormatChange = (nextFormat: MediaFormat) => {
    setFormat(nextFormat);
    setQuality(getDefaultQuality(nextFormat));
  };

  const handlePaste = async () => {
    setPasteFeedback(null);
    if (!navigator.clipboard?.readText) {
      setError(
        "Browser tidak mengizinkan akses clipboard otomatis. Silakan tempel URL secara manual (Ctrl+V / Cmd+V)."
      );
      return;
    }

    try {
      const clipboardText = (await navigator.clipboard.readText()).trim();
      if (!clipboardText) {
        setError("Clipboard kosong. Salin tautan video YouTube terlebih dahulu.");
        return;
      }
      setUrlInput(clipboardText);
      setPasteFeedback("Ditempel!");
      setTimeout(() => setPasteFeedback(null), 1500);
      await fetchVideoInfo(clipboardText);
    } catch {
      setError(
        "Izin clipboard ditolak browser. Tempel tautan langsung ke kolom input."
      );
    }
  };

  const handleClear = () => {
    infoAbortRef.current?.abort();
    setUrlInput("");
    setError(null);
    setVideo(null);
    lastFetchedIdRef.current = null;
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    await fetchVideoInfo(urlInput);
  };

  const qualityOptions = getQualityOptions(format);

  return (
    <section
      id="converter"
      className="relative mx-auto w-full max-w-4xl px-4 pb-12 pt-10 sm:px-6 sm:pt-16"
    >
      {/* Subtle Ambient Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-4 -z-10 h-64 w-3/4 -translate-x-1/2 rounded-full bg-rose-500/10 blur-3xl dark:bg-rose-500/15"
      />

      {/* Hero Copy */}
      <div className="mx-auto max-w-2xl text-center">
        <div className="inline-flex items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-3 py-1 text-xs font-semibold text-rose-700 dark:border-rose-500/30 dark:bg-rose-500/10 dark:text-rose-300">
          <Sparkles className="h-3.5 w-3.5" />
          Cepat • Tanpa Penyimpanan Server • MP3 &amp; MP4
        </div>
        <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-white sm:text-5xl">
          Konversi Video YouTube ke{" "}
          <span className="bg-gradient-to-r from-rose-500 to-orange-500 bg-clip-text text-transparent">
            MP3 &amp; MP4
          </span>
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-zinc-600 dark:text-zinc-400 sm:text-base">
          Tempel tautan dari{" "}
          <code className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-xs text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
            youtube.com
          </code>
          ,{" "}
          <code className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-xs text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
            youtu.be
          </code>
          , atau{" "}
          <code className="rounded bg-zinc-200/70 px-1.5 py-0.5 font-mono text-xs text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
            Shorts
          </code>{" "}
          untuk preview instan dan streaming unduhan berkualitas tinggi.
        </p>
      </div>

      {/* Main Converter Form */}
      <form
        onSubmit={handleSubmit}
        className="mt-8 rounded-3xl border border-zinc-200 bg-white p-3 shadow-xl shadow-zinc-200/60 dark:border-zinc-800 dark:bg-zinc-900/90 dark:shadow-black/40 sm:p-4"
      >
        <div className="flex flex-col gap-3">
          {/* Large URL Input + Paste Button */}
          <div className="relative flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-zinc-400" />
              <input
                type="url"
                inputMode="url"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://www.youtube.com/watch?v=... atau https://youtu.be/..."
                aria-label="Tautan video YouTube"
                className="h-14 w-full rounded-2xl border border-zinc-200 bg-zinc-50 pl-12 pr-11 text-sm text-zinc-900 placeholder-zinc-400 outline-none transition focus:border-rose-500 focus:bg-white focus:ring-4 focus:ring-rose-500/15 dark:border-zinc-800 dark:bg-zinc-950 dark:text-white dark:placeholder-zinc-500 dark:focus:border-rose-500 dark:focus:bg-zinc-950 sm:text-base"
              />
              {urlInput && (
                <button
                  type="button"
                  onClick={handleClear}
                  aria-label="Hapus tautan"
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-zinc-400 transition hover:bg-zinc-200/70 hover:text-zinc-700 dark:hover:bg-zinc-800 dark:hover:text-zinc-200"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handlePaste}
              className="inline-flex h-14 shrink-0 items-center justify-center gap-2 rounded-2xl border border-zinc-200 bg-zinc-100 px-5 text-sm font-semibold text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-200/80 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200 dark:hover:bg-zinc-700"
            >
              <ClipboardPaste className="h-4 w-4 text-rose-500" />
              <span>{pasteFeedback ?? "Paste"}</span>
            </button>
          </div>

          {/* Format + Quality Dropdowns + Convert Button */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-[1fr_1fr_auto]">
            <div>
              <label
                htmlFor="format-select"
                className="mb-1 block px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
              >
                Format Output
              </label>
              <select
                id="format-select"
                value={format}
                onChange={(e) =>
                  handleFormatChange(e.target.value as MediaFormat)
                }
                className="h-12 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-sm font-semibold text-zinc-800 outline-none transition focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              >
                <option value="mp3">MP3 — Audio</option>
                <option value="mp4">MP4 — Video</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="quality-select"
                className="mb-1 block px-1 text-[11px] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
              >
                Kualitas
              </label>
              <select
                id="quality-select"
                value={quality}
                onChange={(e) => setQuality(e.target.value as MediaQuality)}
                className="h-12 w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-sm font-semibold text-zinc-800 outline-none transition focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 dark:border-zinc-800 dark:bg-zinc-950 dark:text-zinc-100"
              >
                {qualityOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                    {opt.badge ? ` (${opt.badge})` : ""}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-end">
              <button
                type="submit"
                disabled={loadingInfo}
                className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-zinc-900 px-6 text-sm font-semibold text-white transition hover:bg-zinc-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-white dark:text-zinc-900 dark:hover:bg-zinc-200 sm:w-auto"
              >
                {loadingInfo ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Memuat...
                  </>
                ) : (
                  <>
                    Cek Video
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Error Message */}
      {error && (
        <div
          role="alert"
          className="mt-5 flex items-start gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-800 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300"
        >
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-500" />
          <div>
            <p className="font-semibold">Tautan tidak dapat diproses</p>
            <p className="mt-0.5 text-xs leading-relaxed opacity-90 sm:text-sm">
              {error}
            </p>
          </div>
        </div>
      )}

      {/* Loading Skeleton Preview */}
      {loadingInfo && (
        <div className="mt-6 rounded-3xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900/90 sm:p-6">
          <div className="grid gap-5 md:grid-cols-[280px_1fr] md:items-center">
            <div className="skeleton-shimmer aspect-video w-full animate-shimmer rounded-2xl" />
            <div className="space-y-3">
              <div className="skeleton-shimmer h-6 w-4/5 animate-shimmer rounded-lg" />
              <div className="skeleton-shimmer h-4 w-2/5 animate-shimmer rounded-lg" />
              <div className="grid grid-cols-2 gap-2.5 pt-2">
                <div className="skeleton-shimmer h-11 animate-shimmer rounded-xl" />
                <div className="skeleton-shimmer h-11 animate-shimmer rounded-xl" />
              </div>
              <div className="skeleton-shimmer h-11 w-full animate-shimmer rounded-xl" />
            </div>
          </div>
        </div>
      )}

      {/* Video Metadata Preview Card */}
      {!loadingInfo && video && (
        <VideoPreviewCard
          video={video}
          format={format}
          quality={quality}
          onFormatChange={handleFormatChange}
          onQualityChange={setQuality}
        />
      )}
    </section>
  );
}
