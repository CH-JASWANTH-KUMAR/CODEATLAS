"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Compass, Github } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export const HeroHeader = () => {
  const [isScrolled, setIsScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 50);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <header>
      <nav className="fixed z-20 w-full px-3">
        <div
          className={cn(
            "mx-auto mt-3 w-full max-w-6xl rounded-xl border border-white/10 bg-background/70 px-3 shadow-2xl shadow-cyan-950/20 backdrop-blur-xl transition-all duration-300 sm:px-5",
            isScrolled && "max-w-4xl border-primary/20 bg-background/85",
          )}
        >
          <div className="flex items-center justify-between gap-3 py-3">
            <Link href="/" className="flex min-w-0 items-center gap-2.5">
              <div className="relative flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/30 bg-primary/10 text-primary shadow-[0_0_24px_rgba(34,211,238,0.22)]">
                <Compass className="size-4" />
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-semibold tracking-normal text-foreground sm:text-base">
                  CodeAtlas
                </h2>
                <p className="hidden text-[10px] uppercase tracking-[0.18em] text-muted-foreground sm:block">
                  Architecture Navigator
                </p>
              </div>
            </Link>

            <div className="flex items-center gap-2">
              <Button asChild variant="ghost" size="sm" className="hidden text-muted-foreground hover:text-foreground sm:inline-flex">
                <a href="#features">Features</a>
              </Button>
              <Button asChild variant="outline" size="sm" className="border-primary/20 bg-primary/5 hover:bg-primary/10">
                <a
                  href="#analyze"
                  className="flex items-center gap-1.5"
                >
                  <Github className="size-4" />
                  <span className="hidden sm:inline">Analyze</span>
                </a>
              </Button>
            </div>
          </div>
        </div>
      </nav>
    </header>
  );
};
