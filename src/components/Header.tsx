import Link from "next/link";
import { Youtube } from "lucide-react";
import { ThemeToggle } from "./ThemeToggle";

export function Header() {
  return (
    <header className="sticky top-0 z-40 border-b border-zinc-200/80 bg-white/80 backdrop-blur-md dark:border-zinc-800/80 dark:bg-zinc-950/80">
      <div className="mx-auto flex h-16 max-w-5xl items-center justify-between px-4 sm:px-6">
        <Link
          href="/"
          className="group inline-flex items-center gap-2.5 focus:outline-none"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-rose-500 to-red-600 text-white shadow-md shadow-rose-500/20 transition-transform group-hover:scale-105">
            <Youtube className="h-5 w-5" />
          </span>
          <span className="text-lg font-bold tracking-tight text-zinc-900 dark:text-white">
            YT<span className="text-rose-500">Conv</span>
          </span>
        </Link>

        <nav className="flex items-center gap-3 sm:gap-5">
          <a
            href="#converter"
            className="hidden text-sm font-medium text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white sm:inline-block"
          >
            Konverter
          </a>
          <a
            href="#faq"
            className="text-sm font-medium text-zinc-600 transition hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-white"
          >
            FAQ
          </a>
          <ThemeToggle />
        </nav>
      </div>
    </header>
  );
}
