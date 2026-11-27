import Link from "next/link";
import { ButtonLink, LayersIcon } from "@/components/ui";

export function LandingHeader() {
  return (
    <header className="sticky top-0 z-20 border-b border-zinc-200/70 bg-white/80 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/80">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between px-4 sm:px-8">
        <Link href="/" className="flex items-center gap-2">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-600 text-white">
            <LayersIcon className="h-5 w-5" />
          </span>
          <span className="text-base font-bold tracking-tight text-zinc-950 dark:text-white">
            Omzetly
          </span>
        </Link>

        <nav className="hidden items-center gap-6 text-sm font-medium text-zinc-600 sm:flex dark:text-zinc-300">
          <a href="#fitur" className="hover:text-emerald-600 dark:hover:text-emerald-400">
            Fitur
          </a>
          <a href="#cara-kerja" className="hover:text-emerald-600 dark:hover:text-emerald-400">
            Cara kerja
          </a>
          <a href="#tentang" className="hover:text-emerald-600 dark:hover:text-emerald-400">
            Tentang
          </a>
        </nav>

        <div className="flex items-center gap-2">
          <ButtonLink href="/login" variant="ghost" size="sm">
            Masuk
          </ButtonLink>
          <ButtonLink href="/register" size="sm">
            Mulai gratis
          </ButtonLink>
        </div>
      </div>
    </header>
  );
}
