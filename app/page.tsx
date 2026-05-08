"use client";

import { Suspense, useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { Footer } from "@/components/footer";
import { HeroHeader } from "@/components/header";
import { RepoAnalyzer } from "@/components/repo-analyzer";
import { useAnalysis } from "@/hooks/use-analysis";
import { Brain, GitBranch, Network, SearchCode } from "lucide-react";

const featureHighlights = [
  {
    icon: SearchCode,
    title: "Codebase briefing",
    description: "Surface the structure, intent, and hotspots of unfamiliar repositories.",
  },
  {
    icon: GitBranch,
    title: "Architecture map",
    description: "Move from files to systems with generated architecture and data-flow views.",
  },
  {
    icon: Network,
    title: "Dependency navigation",
    description: "Trace relationships and understand how modules connect before you change code.",
  },
  {
    icon: Brain,
    title: "AI engineering context",
    description: "Get prioritized insights that help you onboard without reading every file first.",
  },
];

function HomeContent() {
  const searchParams = useSearchParams();
  const { analyze } = useAnalysis();

  useEffect(() => {
    const repoParam = searchParams.get("repo");
    const branchParam = searchParams.get("branch");

    if (repoParam) {
      analyze(repoParam, branchParam || undefined);
    }
  }, [searchParams, analyze]);

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-background text-foreground">
      <div className="fixed inset-0 -z-10 pointer-events-none">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(34,211,238,0.18),transparent_32%),linear-gradient(180deg,rgba(5,10,18,0.2),transparent_44%)]" />
        <div className="absolute inset-0 bg-[linear-gradient(rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:48px_48px] opacity-25" />
        <div className="absolute inset-x-0 top-0 h-96 bg-linear-to-b from-primary/10 to-transparent blur-3xl" />
      </div>

      <main className="relative flex min-h-screen flex-col">
        <div className="pb-24">
          <HeroHeader />
        </div>

        <section className="flex-1 px-4 pb-16 pt-6 sm:px-6 lg:px-8" id="analyze">
          <div className="mx-auto flex max-w-6xl flex-col items-center">
            <div className="max-w-4xl text-center">
              <div className="mb-5 inline-flex items-center rounded-full border border-primary/20 bg-primary/10 px-3 py-1 text-xs font-medium text-primary shadow-[0_0_36px_rgba(34,211,238,0.14)]">
                AI onboarding workspace
              </div>
              <h1 className="text-balance text-4xl font-semibold tracking-normal text-foreground sm:text-6xl lg:text-7xl">
                CodeAtlas
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-balance text-lg text-muted-foreground sm:text-xl">
                Navigate any codebase in minutes.
              </p>
              <p className="mx-auto mt-4 max-w-3xl text-sm leading-6 text-muted-foreground/80 sm:text-base">
                Drop in a public GitHub repository and get an AI-generated workspace for architecture, dependencies, file structure, and engineering insights.
              </p>
            </div>

            <div className="mt-10 w-full max-w-4xl">
              <RepoAnalyzer />
            </div>

            <div id="features" className="mt-14 grid w-full grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {featureHighlights.map(({ icon: Icon, title, description }) => (
                <div
                  key={title}
                  className="group rounded-lg border border-white/10 bg-card/55 p-4 backdrop-blur transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/25 hover:bg-card/80 hover:shadow-[0_0_32px_rgba(34,211,238,0.08)]"
                >
                  <div className="mb-4 flex size-9 items-center justify-center rounded-md border border-primary/20 bg-primary/10 text-primary">
                    <Icon className="size-4" />
                  </div>
                  <h2 className="text-sm font-medium text-foreground">{title}</h2>
                  <p className="mt-2 text-xs leading-5 text-muted-foreground">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-background" />}>
      <HomeContent />
    </Suspense>
  );
}
