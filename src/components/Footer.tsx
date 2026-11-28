export function Footer() {
  return (
    <footer className="border-t border-zinc-200/80 bg-white/60 py-8 dark:border-zinc-800/80 dark:bg-zinc-950/60">
      <div className="mx-auto flex max-w-5xl flex-col items-center justify-between gap-3 px-4 text-center text-xs text-zinc-500 dark:text-zinc-400 sm:flex-row sm:px-6 sm:text-left">
        <p>
          <span className="font-semibold text-zinc-800 dark:text-zinc-200">
            YTConv
          </span>{" "}
          — Gunakan hanya untuk konten bebas hak cipta atau penggunaan pribadi yang sah.
        </p>
        <p>Built with Next.js App Router &amp; Vercel Streaming</p>
      </div>
    </footer>
  );
}
