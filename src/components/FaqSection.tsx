"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Format tautan YouTube apa saja yang didukung?",
    answer:
      "YTConv mendukung tautan standar youtube.com/watch?v=..., tautan pendek youtu.be/..., YouTube Shorts (youtube.com/shorts/...), serta tautan mobile dan embed. Preview video muncul otomatis saat tautan valid ditempelkan.",
  },
  {
    question: "Pilihan kualitas MP3 dan MP4 apa saja yang tersedia?",
    answer:
      "Untuk audio MP3 tersedia pilihan bitrate 128 kbps, 192 kbps, dan 320 kbps (HD). Untuk video MP4 tersedia pilihan resolusi 360p, 720p (HD), dan 1080p (Full HD).",
  },
  {
    question: "Apakah YTConv menyimpan file video atau audio di server?",
    answer:
      "Tidak. YTConv menggunakan arsitektur serverless streaming langsung (ReadableStream). File dialirkan langsung dari backend konverter ke perangkat Anda tanpa disimpan di disk server maupun melacak riwayat unduhan Anda.",
  },
  {
    question: "Mengapa beberapa video gagal diproses atau dibatasi?",
    answer:
      "Video yang bersifat privat, dibatasi usia (age-restricted), siaran langsung aktif, atau diblokir hak cipta/wilayah oleh YouTube tidak dapat diambil oleh layanan publik. Pastikan video bersifat publik dan dapat diakses secara normal.",
  },
  {
    question: "Apakah layanan ini gratis dan ada batas pemakaian?",
    answer:
      "Ya, gratis digunakan. Untuk menjaga stabilitas server dari penyalahgunaan otomatis, terdapat pembatasan permintaan (rate limiting) ringan per alamat IP.",
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="mx-auto w-full max-w-3xl px-4 pb-20 pt-8 sm:px-6">
      <div className="mb-8 text-center">
        <span className="inline-block rounded-full border border-zinc-200 bg-white px-3 py-1 text-xs font-semibold uppercase tracking-wider text-zinc-600 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-400">
          FAQ
        </span>
        <h2 className="mt-3 text-2xl font-bold tracking-tight text-zinc-900 dark:text-white sm:text-3xl">
          Pertanyaan yang Sering Diajukan
        </h2>
        <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
          Informasi singkat mengenai format, kualitas, dan cara kerja YTConv.
        </p>
      </div>

      <div className="space-y-3">
        {FAQ_ITEMS.map((item, idx) => {
          const isOpen = openIndex === idx;
          return (
            <div
              key={item.question}
              className="overflow-hidden rounded-2xl border border-zinc-200 bg-white transition dark:border-zinc-800 dark:bg-zinc-900/70"
            >
              <button
                type="button"
                onClick={() => setOpenIndex(isOpen ? null : idx)}
                aria-expanded={isOpen}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left text-sm font-semibold text-zinc-900 transition hover:bg-zinc-50 dark:text-zinc-100 dark:hover:bg-zinc-800/50 sm:text-base"
              >
                <span>{item.question}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 text-zinc-500 transition-transform duration-200 ${
                    isOpen ? "rotate-180 text-rose-500" : ""
                  }`}
                />
              </button>
              {isOpen && (
                <div className="border-t border-zinc-100 px-5 py-4 text-sm leading-relaxed text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
                  {item.answer}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
