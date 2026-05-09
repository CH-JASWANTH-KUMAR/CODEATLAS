"use client";

import type { ComponentType, ReactNode } from "react";
import { BookOpen, Code2, Compass, FileCode, GitPullRequest, Route } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { OnboardingGuide } from "@/lib/types";
import { cn } from "@/lib/utils";

interface OnboardingPanelProps {
  onboardingGuide?: Partial<OnboardingGuide>;
}

const emptyOnboarding: OnboardingGuide = {
  startHere: [],
  architectureOverview: {
    structure:
      "The analysis did not include a dedicated onboarding summary for this repository yet.",
    frontendBackend:
      "Use the architecture and dependency sections below to inspect the frontend, backend, and shared module boundaries.",
    requestFlow:
      "Follow the data-flow view and key files to trace how user input moves through the codebase.",
  },
  keyExecutionFlow: [],
  criticalFiles: [],
  contributorGuide: {
    whereToBegin:
      "Start with the repository structure, then inspect the safest files highlighted by the analysis.",
    safeAreas: ["Documentation", "Small UI components", "Tests", "Configuration comments"],
  },
};

export function OnboardingPanel({ onboardingGuide }: OnboardingPanelProps) {
  const guide = normalizeOnboarding(onboardingGuide);
  const hasGeneratedContent = Boolean(onboardingGuide?.startHere?.length);

  return (
    <Card className="overflow-hidden border-border/60 bg-background py-0 shadow-sm">
      <CardHeader className="border-b border-border/50 bg-muted/20 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base font-semibold text-foreground">
              <span className="rounded-md bg-primary/10 p-1.5">
                <Compass className="h-4 w-4 text-primary" />
              </span>
              Smart Onboarding
            </CardTitle>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              A first-day workspace for understanding the repository, following request flow,
              and choosing a safe place to contribute.
            </p>
          </div>
          <Badge
            variant="outline"
            className={cn(
              "w-fit border-primary/20 bg-primary/10 text-primary",
              !hasGeneratedContent && "border-border bg-muted text-muted-foreground",
            )}
          >
            {hasGeneratedContent ? "AI generated" : "Awaiting fresh analysis"}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:space-y-5 sm:p-6">
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.05fr_0.95fr]">
          <PanelSection
            icon={BookOpen}
            title="Start Here"
            className="min-h-64"
          >
            {guide.startHere.length > 0 ? (
              <ol className="space-y-3">
                {guide.startHere.map((item, index) => (
                  <li key={`${item.path}-${index}`} className="flex gap-3">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-primary/10 text-xs font-semibold text-primary">
                      {index + 1}
                    </span>
                    <FileReason path={item.path} reason={item.reason} />
                  </li>
                ))}
              </ol>
            ) : (
              <EmptyCopy text="Run a fresh analysis to generate the best entry-point files." />
            )}
          </PanelSection>

          <PanelSection icon={Route} title="Architecture Overview">
            <div className="space-y-4">
              <NarrativeBlock label="Structure" text={guide.architectureOverview.structure} />
              <NarrativeBlock
                label="Frontend and backend"
                text={guide.architectureOverview.frontendBackend}
              />
              <NarrativeBlock label="Request flow" text={guide.architectureOverview.requestFlow} />
            </div>
          </PanelSection>
        </div>

        <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
          <PanelSection icon={Code2} title="Key Execution Flow" className="xl:col-span-2">
            {guide.keyExecutionFlow.length > 0 ? (
              <div className="space-y-3">
                {guide.keyExecutionFlow.map((item, index) => (
                  <div
                    key={`${item.step}-${index}`}
                    className="rounded-lg border border-border/50 bg-muted/15 p-3"
                  >
                    <div className="flex items-start gap-3">
                      <span className="mt-0.5 h-2 w-2 shrink-0 rounded-full bg-primary" />
                      <div className="min-w-0">
                        <h4 className="text-sm font-medium text-foreground">{item.step}</h4>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                          {item.description}
                        </p>
                        {item.files && item.files.length > 0 && (
                          <FilePills files={item.files} className="mt-2" />
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <EmptyCopy text="Execution flow guidance will appear here after onboarding data is generated." />
            )}
          </PanelSection>

          <PanelSection icon={FileCode} title="Critical Files">
            {guide.criticalFiles.length > 0 ? (
              <div className="space-y-3">
                {guide.criticalFiles.slice(0, 5).map((item, index) => (
                  <div key={`${item.path}-${index}`} className="border-b border-border/40 pb-3 last:border-0 last:pb-0">
                    <FileReason path={item.path} reason={item.reason} />
                  </div>
                ))}
              </div>
            ) : (
              <EmptyCopy text="The top contributor files will appear after a fresh AI analysis." />
            )}
          </PanelSection>
        </div>

        <PanelSection icon={GitPullRequest} title="Contributor Guide">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_1fr]">
            <NarrativeBlock label="Where to begin" text={guide.contributorGuide.whereToBegin} />
            <div>
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground/70">
                Safe beginner-friendly areas
              </p>
              <div className="flex flex-wrap gap-2">
                {guide.contributorGuide.safeAreas.map((area) => (
                  <Badge key={area} variant="secondary" className="bg-muted text-muted-foreground">
                    {area}
                  </Badge>
                ))}
              </div>
              {guide.contributorGuide.firstTasks && guide.contributorGuide.firstTasks.length > 0 && (
                <ul className="mt-3 space-y-2 text-sm text-muted-foreground">
                  {guide.contributorGuide.firstTasks.map((task) => (
                    <li key={task} className="flex gap-2">
                      <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70" />
                      <span>{task}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </PanelSection>
      </CardContent>
    </Card>
  );
}

function PanelSection({
  icon: Icon,
  title,
  className,
  children,
}: {
  icon: ComponentType<{ className?: string }>;
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("rounded-xl border border-border/60 bg-card/50 p-4", className)}>
      <div className="mb-4 flex items-center gap-2">
        <span className="rounded-md bg-primary/10 p-1.5">
          <Icon className="h-4 w-4 text-primary" />
        </span>
        <h3 className="text-sm font-semibold text-foreground">{title}</h3>
      </div>
      {children}
    </section>
  );
}

function FileReason({ path, reason }: { path: string; reason: string }) {
  return (
    <div className="min-w-0">
      <code className="break-words rounded bg-muted px-1.5 py-0.5 font-mono text-xs text-foreground">
        {path}
      </code>
      <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{reason}</p>
    </div>
  );
}

function NarrativeBlock({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <p className="mb-1 text-xs font-medium uppercase tracking-wide text-muted-foreground/70">
        {label}
      </p>
      <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>
    </div>
  );
}

function FilePills({ files, className }: { files: string[]; className?: string }) {
  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {files.slice(0, 4).map((file) => (
        <code
          key={file}
          className="inline-flex items-center gap-1 rounded bg-background px-2 py-0.5 font-mono text-xs text-muted-foreground"
        >
          <FileCode className="h-3 w-3" />
          {file}
        </code>
      ))}
    </div>
  );
}

function EmptyCopy({ text }: { text: string }) {
  return <p className="text-sm leading-relaxed text-muted-foreground">{text}</p>;
}

function normalizeOnboarding(onboardingGuide?: Partial<OnboardingGuide>): OnboardingGuide {
  return {
    startHere: onboardingGuide?.startHere ?? emptyOnboarding.startHere,
    architectureOverview: {
      structure:
        onboardingGuide?.architectureOverview?.structure ??
        emptyOnboarding.architectureOverview.structure,
      frontendBackend:
        onboardingGuide?.architectureOverview?.frontendBackend ??
        emptyOnboarding.architectureOverview.frontendBackend,
      requestFlow:
        onboardingGuide?.architectureOverview?.requestFlow ??
        emptyOnboarding.architectureOverview.requestFlow,
    },
    keyExecutionFlow:
      onboardingGuide?.keyExecutionFlow ?? emptyOnboarding.keyExecutionFlow,
    criticalFiles: onboardingGuide?.criticalFiles ?? emptyOnboarding.criticalFiles,
    contributorGuide: {
      whereToBegin:
        onboardingGuide?.contributorGuide?.whereToBegin ??
        emptyOnboarding.contributorGuide.whereToBegin,
      safeAreas:
        onboardingGuide?.contributorGuide?.safeAreas ??
        emptyOnboarding.contributorGuide.safeAreas,
      firstTasks: onboardingGuide?.contributorGuide?.firstTasks,
    },
  };
}
