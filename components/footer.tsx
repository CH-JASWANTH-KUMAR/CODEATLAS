import { Compass } from "lucide-react";
import Link from "next/link";

export function Footer() {
  return (
    <footer className="relative z-10 w-full border-t border-white/10 bg-background/80">
      <div className="container mx-auto flex flex-col gap-4 px-4 py-7 sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
            <Compass className="size-4" />
          </div>
          <div>
            <p className="text-sm font-semibold text-foreground">CodeAtlas</p>
            <p className="text-xs text-muted-foreground">
              Navigate any codebase in minutes.
            </p>
          </div>
        </Link>

        <div className="flex items-center gap-4 text-xs text-muted-foreground">
          <Link href="/terms" className="transition-colors hover:text-foreground">
            Terms
          </Link>
          <Link href="/privacy" className="transition-colors hover:text-foreground">
            Privacy
          </Link>
        </div>
      </div>
    </footer>
  );
}
