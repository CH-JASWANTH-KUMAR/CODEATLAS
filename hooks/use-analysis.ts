"use client";

import { useCallback, useState, useRef } from "react";
import { useAnalysisContext } from "@/context/analysis-context";
import {
  RepoMetadata,
  FileNode,
  AnalysisResult,
  BranchInfo,
  OnboardingGuide,
  ArchitectureComponent,
} from "@/lib/types";
import { analysisStorage } from "@/lib/storage";
import { UserTier, canAccessFeature } from "@/lib/tiers";

const GITHUB_URL_REGEX =
  /(?:https?:\/\/)?(?:www\.)?github\.com\/([^\/]+\/[^\/\s?#]+)/;
const SIMPLE_REPO_REGEX = /^([^\/\s]+\/[^\/\s]+)$/;

function extractRepoFullName(url: string): string | null {
  const match = url.match(GITHUB_URL_REGEX);
  if (match) return match[1].replace(/\.git$/, "");
  const simple = url.trim().match(SIMPLE_REPO_REGEX);
  return simple ? simple[1] : null;
}

const LOADING_MESSAGES = [
  "Scanning repository...",
  "Analyzing patterns...",
  "Checking architecture...",
  "Generating insights...",
  "Evaluating code quality...",
  "Building recommendations...",
  "Preparing results...",
  "Finalizing analysis...",
];

/**
 * Strip gated data from the result based on user tier.
 * This ensures gated content is never stored in React state or localStorage.
 */
function stripGatedData(
  data: Partial<AnalysisResult>,
  tier: UserTier,
): Partial<AnalysisResult> {
  const stripped = { ...data };

  // AI Insights: pro only
  if (!canAccessFeature(tier, "aiInsights")) {
    stripped.insights = undefined;
  }

  // Data Flow: pro only
  if (!canAccessFeature(tier, "dataFlow")) {
    stripped.dataFlow = undefined;
  }

  return stripped;
}

export function useAnalysis() {
  const {
    status,
    result,
    tier,
    setStatus,
    setResult,
    updateResult,
    setTier,
    reset: contextReset,
    isLoading,
    isComplete,
    hasError,
    isIdle,
  } = useAnalysisContext();

  const [isCached, setIsCached] = useState(false);
  const [currentRepoUrl, setCurrentRepoUrl] = useState<string | null>(null);
  const [currentBranch, setCurrentBranch] = useState<string | undefined>();
  const abortRef = useRef<AbortController | null>(null);
  const tierRef = useRef<UserTier>("anonymous");

  const analyze = useCallback(
    async (url: string, branch?: string, skipCache = false) => {
      const repoFullName = extractRepoFullName(url);
      if (!repoFullName) {
        setStatus({
          stage: "error",
          progress: 0,
          currentStep: "",
          error: "Invalid GitHub URL",
        });
        return;
      }

      abortRef.current?.abort();
      setCurrentRepoUrl(url);
      setCurrentBranch(branch);

      if (!skipCache) {
        const cached = analysisStorage.get(repoFullName, branch);
        if (cached) {
          const normalized = normalizeCachedResult(cached as AnalysisResult);
          setResult(normalized);
          setIsCached(true);
          setStatus({
            stage: "complete",
            progress: 100,
            currentStep: "Loaded from cache",
          });
          return;
        }
      }

      setIsCached(false);
      setStatus({
        stage: "fetching",
        progress: 5,
        currentStep: "Connecting...",
      });
      setResult(null);
      abortRef.current = new AbortController();

      try {
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url, branch }),
          signal: abortRef.current.signal,
        });

        if (!response.ok) {
          const error = await response.json();
          throw new Error(error.error || "Analysis failed");
        }

        const reader = response.body?.getReader();
        if (!reader) throw new Error("No response body");

        const decoder = new TextDecoder();
        let buffer = "";
        let aiContent = "";
        let currentResult: Partial<AnalysisResult> = {};
        let streamTier: UserTier = "anonymous";

        setStatus({
          stage: "fetching",
          progress: 15,
          currentStep: "Fetching data...",
        });

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n\n");
          buffer = lines.pop() || "";

          for (const line of lines) {
            if (!line.startsWith("data: ")) continue;
            try {
              const data = JSON.parse(line.slice(6));

              switch (data.type) {
                case "tier":
                  streamTier = data.data as UserTier;
                  tierRef.current = streamTier;
                  setTier(streamTier);
                  break;
                case "metadata": {
                  const {
                    metadata,
                    fileTree,
                    fileStats,
                    branch: b,
                    availableBranches,
                  } = data.data;
                  currentResult = {
                    metadata,
                    fileTree,
                    fileStats,
                    branch: b,
                    availableBranches,
                  };
                  setCurrentBranch(b);
                  updateResult(currentResult);
                  setStatus({
                    stage: "analyzing",
                    progress: 20,
                    currentStep: `Analyzing ${b}...`,
                  });
                  break;
                }
                case "scores":
                  currentResult = { ...currentResult, scores: data.data };
                  updateResult(currentResult);
                  setStatus({
                    stage: "analyzing",
                    progress: 30,
                    currentStep: "Scores ready...",
                  });
                  break;
                case "automations":
                  currentResult = { ...currentResult, automations: data.data };
                  updateResult(currentResult);
                  setStatus({
                    stage: "analyzing",
                    progress: 40,
                    currentStep: "Automations ready...",
                  });
                  break;
                case "refactors":
                  currentResult = { ...currentResult, refactors: data.data };
                  updateResult(currentResult);
                  setStatus({
                    stage: "analyzing",
                    progress: 50,
                    currentStep: "Refactors ready...",
                  });
                  break;
                case "content":
                  aiContent += data.data;
                  // Asymptotic progress: starts fast, slows near 98%.
                  // Never hard-caps, so the bar always keeps moving.
                  const len = aiContent.length;
                  const contentProgress = 50 + 48 * (1 - Math.exp(-len / 4000));
                  const msgIdx = Math.min(
                    Math.floor(len / 600),
                    LOADING_MESSAGES.length - 1,
                  );
                  setStatus({
                    stage: "analyzing",
                    progress: Math.min(contentProgress, 98),
                    currentStep: LOADING_MESSAGES[msgIdx],
                  });
                  break;
                case "error":
                  throw new Error(data.data);
                case "done": {
                  const final = processFinalResult(aiContent, currentResult);
                  // Strip gated data based on tier BEFORE storing
                  const gated = stripGatedData(final, streamTier);
                  console.debug("OnboardingGuide in React state:", gated.onboardingGuide);
                  updateResult(gated);
                  if (currentResult.metadata?.fullName) {
                    analysisStorage.set(
                      currentResult.metadata.fullName,
                      gated as AnalysisResult,
                      currentResult.branch,
                    );
                  }
                  setStatus({
                    stage: "complete",
                    progress: 100,
                    currentStep: "Complete!",
                  });
                  break;
                }
              }
            } catch (e) {
              if (e instanceof Error && e.message !== "done")
                console.error("Parse error:", e);
            }
          }
        }
      } catch (error) {
        if (error instanceof Error && error.name === "AbortError") return;
        setStatus({
          stage: "error",
          progress: 0,
          currentStep: "",
          error: error instanceof Error ? error.message : "Analysis failed",
        });
      } finally {
        abortRef.current = null;
      }
    },
    [setStatus, setResult, updateResult, setTier],
  );

  const analyzeBranch = useCallback(
    async (branch: string) => {
      if (currentRepoUrl) await analyze(currentRepoUrl, branch, true);
    },
    [currentRepoUrl, analyze],
  );

  const refresh = useCallback(async () => {
    if (!currentRepoUrl) return;
    const name = extractRepoFullName(currentRepoUrl);
    if (name) analysisStorage.remove(name, currentBranch);
    setIsCached(false);
    await analyze(currentRepoUrl, currentBranch, true);
  }, [currentRepoUrl, currentBranch, analyze]);

  const reset = useCallback(() => {
    abortRef.current?.abort();
    contextReset();
    setIsCached(false);
    setCurrentRepoUrl(null);
    setCurrentBranch(undefined);
  }, [contextReset]);

  const clearCache = useCallback(() => {
    if (!currentRepoUrl) return;
    const name = extractRepoFullName(currentRepoUrl);
    if (name) {
      analysisStorage.remove(name, currentBranch);
      setIsCached(false);
    }
  }, [currentRepoUrl, currentBranch]);

  return {
    analyze,
    analyzeBranch,
    refresh,
    reset,
    clearCache,
    status,
    result,
    tier,
    isLoading,
    isComplete,
    hasError,
    isIdle,
    isCached,
    currentRepoUrl,
    currentBranch,
  };
}

function processFinalResult(
  aiContent: string,
  current: Partial<AnalysisResult>,
): Partial<AnalysisResult> {
  try {
    const match = aiContent.match(/\{[\s\S]*\}/);
    if (match) {
      console.debug("Raw AI JSON response:", match[0]);
      const data = JSON.parse(match[0]);
      console.debug("Parsed onboardingGuide:", data.onboardingGuide ?? data.onboarding);
      const fallbackOnboarding = buildFallbackOnboarding(current);
      const mergedOnboarding = mergeOnboardingGuide(
        data.onboardingGuide ?? data.onboarding,
        fallbackOnboarding,
      );
      const fallbackArchitecture = buildFallbackArchitecture(
        current.fileTree,
        data.techStack || current.techStack || [],
      );
      const architecture =
        data.architecture && data.architecture.length > 0
          ? data.architecture
          : fallbackArchitecture;
      return {
        ...current,
        summary: data.summary || "",
        whatItDoes: data.whatItDoes || "",
        targetAudience: data.targetAudience || "",
        techStack: data.techStack || [],
        howToRun: data.howToRun || [],
        keyFolders: data.keyFolders || [],
        onboardingGuide: mergedOnboarding,
        insights: data.insights || [],
        coreFeatures: data.coreFeatures || [],
        keyConcepts: data.keyConcepts || [],
        designPatterns: data.designPatterns || [],
        architecture,
        dataFlow: data.dataFlow || { nodes: [], edges: [] },
        dependencyGraph: data.dependencyGraph || { nodes: [], edges: [] },
        diagrams: data.diagrams,
        scores: current.scores,
        automations: current.automations,
        refactors: current.refactors,
      };
    }
  } catch (e) {
    console.error("Parse error:", e);
  }

  return {
    ...current,
    summary: "Analysis completed.",
    onboardingGuide: buildFallbackOnboarding(current),
    insights: [],
    coreFeatures: [],
    keyConcepts: [],
    designPatterns: [],
    architecture: buildFallbackArchitecture(current.fileTree, current.techStack || []),
    dataFlow: { nodes: [], edges: [] },
    dependencyGraph: { nodes: [], edges: [] },
    scores: current.scores,
    automations: current.automations,
    refactors: current.refactors,
  };
}

function normalizeCachedResult(result: AnalysisResult): AnalysisResult {
  const legacyOnboarding = (result as AnalysisResult & { onboarding?: OnboardingGuide })
    .onboarding;
  const onboardingGuide =
    result.onboardingGuide || legacyOnboarding || buildFallbackOnboarding(result);
  const architecture =
    result.architecture && result.architecture.length > 0
      ? result.architecture
      : buildFallbackArchitecture(result.fileTree, result.techStack || []);

  return { ...result, onboardingGuide, architecture };
}

function buildFallbackOnboarding(current: Partial<AnalysisResult>): OnboardingGuide {
  const filePaths = flattenFileTree(current.fileTree, 220);
  const topDirs = getTopLevelDirectories(current.fileTree);
  const startHere = pickStartHereFiles(filePaths);
  const criticalFiles = pickCriticalFiles(filePaths, startHere);
  const architectureOverview = buildArchitectureOverview(topDirs, filePaths);
  const keyExecutionFlow = buildExecutionFlow(filePaths, startHere);

  return {
    startHere,
    architectureOverview,
    keyExecutionFlow,
    criticalFiles,
    contributorGuide: buildContributorGuide(topDirs, startHere),
  };
}

function mergeOnboardingGuide(
  primary: Partial<OnboardingGuide> | undefined,
  fallback: OnboardingGuide,
): OnboardingGuide {
  return {
    startHere:
      primary?.startHere && primary.startHere.length > 0
        ? primary.startHere
        : fallback.startHere,
    architectureOverview: {
      structure:
        normalizeText(primary?.architectureOverview?.structure) ??
        fallback.architectureOverview.structure,
      frontendBackend:
        normalizeText(primary?.architectureOverview?.frontendBackend) ??
        fallback.architectureOverview.frontendBackend,
      requestFlow:
        normalizeText(primary?.architectureOverview?.requestFlow) ??
        fallback.architectureOverview.requestFlow,
    },
    keyExecutionFlow:
      primary?.keyExecutionFlow && primary.keyExecutionFlow.length > 0
        ? primary.keyExecutionFlow
        : fallback.keyExecutionFlow,
    criticalFiles:
      primary?.criticalFiles && primary.criticalFiles.length > 0
        ? primary.criticalFiles
        : fallback.criticalFiles,
    contributorGuide: {
      whereToBegin:
        normalizeText(primary?.contributorGuide?.whereToBegin) ??
        fallback.contributorGuide.whereToBegin,
      safeAreas:
        primary?.contributorGuide?.safeAreas &&
        primary.contributorGuide.safeAreas.length > 0
          ? primary.contributorGuide.safeAreas
          : fallback.contributorGuide.safeAreas,
      firstTasks:
        primary?.contributorGuide?.firstTasks &&
        primary.contributorGuide.firstTasks.length > 0
          ? primary.contributorGuide.firstTasks
          : fallback.contributorGuide.firstTasks,
    },
  };
}

function normalizeText(value?: string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

function flattenFileTree(nodes: FileNode[] | undefined, limit: number): string[] {
  if (!nodes) return [];
  const result: string[] = [];
  const stack = [...nodes];

  while (stack.length > 0 && result.length < limit) {
    const node = stack.shift();
    if (!node) break;
    if (node.type === "file") {
      result.push(node.path);
    }
    if (node.children && node.children.length > 0) {
      stack.push(...node.children);
    }
  }

  return result;
}

function getTopLevelDirectories(nodes: FileNode[] | undefined): string[] {
  if (!nodes) return [];
  return nodes
    .filter((node) => node.type === "directory")
    .map((node) => node.name)
    .filter(Boolean);
}

function pickStartHereFiles(files: string[]): OnboardingGuide["startHere"] {
  const candidates: Array<{ pattern: RegExp; reason: string }> = [
    {
      pattern: /README\.md$/i,
      reason: "High-level project overview, goals, and setup steps.",
    },
    {
      pattern: /(app|src\/app)\/page\.(t|j)sx?$/i,
      reason: "Primary UI entry point that orchestrates the first user flow.",
    },
    {
      pattern: /(app|src\/app)\/layout\.(t|j)sx?$/i,
      reason: "Global layout and shared providers for the application shell.",
    },
    {
      pattern: /(app|src\/app)\/api\/.+\/route\.(t|j)s$/i,
      reason: "API entry for analysis or data workflows triggered by the UI.",
    },
    {
      pattern: /components\/.+\.(t|j)sx?$/i,
      reason: "Core UI components that shape the primary user experience.",
    },
    {
      pattern: /hooks\/.+\.(t|j)sx?$/i,
      reason: "Shared hooks that coordinate fetching, state, or orchestration logic.",
    },
    {
      pattern: /lib\/.+\.(t|j)s$/i,
      reason: "Shared utilities and backend integrations used across the app.",
    },
    {
      pattern: /prisma\/schema\.prisma$/i,
      reason: "Database schema defining the core data model.",
    },
    {
      pattern: /package\.json$/i,
      reason: "Scripts and dependencies that define how the project is built and run.",
    },
  ];

  const picked: OnboardingGuide["startHere"] = [];
  const used = new Set<string>();

  for (const candidate of candidates) {
    const match = files.find((file) => candidate.pattern.test(file));
    if (match && !used.has(match)) {
      picked.push({ path: match, reason: candidate.reason });
      used.add(match);
    }
  }

  for (const file of files) {
    if (picked.length >= 4) break;
    if (!used.has(file)) {
      picked.push({
        path: file,
        reason: "Useful starting point to trace the main flow and shared utilities.",
      });
      used.add(file);
    }
  }

  if (picked.length === 0) {
    picked.push({
      path: "Repository root",
      reason: "Begin with the top-level folders to understand the project shape.",
    });
  }

  return picked.slice(0, 7);
}

function pickCriticalFiles(
  files: string[],
  startHere: OnboardingGuide["startHere"],
): OnboardingGuide["criticalFiles"] {
  const critical: OnboardingGuide["criticalFiles"] = [...startHere].slice(0, 5);
  const used = new Set(critical.map((item) => item.path));
  for (const file of files) {
    if (critical.length >= 5) break;
    if (!used.has(file)) {
      critical.push({
        path: file,
        reason: "Important file for understanding key logic or project structure.",
      });
      used.add(file);
    }
  }
  return critical;
}

function buildArchitectureOverview(
  topDirs: string[],
  files: string[],
): OnboardingGuide["architectureOverview"] {
  const dirList = topDirs.slice(0, 8).join(", ");
  const hasApp = files.some((file) => /(app|src\/app)\//i.test(file));
  const hasPages = files.some((file) => /pages\//i.test(file));
  const hasApi = files.some((file) => /(app|src\/app)\/api\//i.test(file));
  const hasLib = files.some((file) => /lib\//i.test(file));
  const hasHooks = files.some((file) => /hooks\//i.test(file));

  const structureParts = [
    dirList ? `Top-level areas include ${dirList}.` : undefined,
    hasApp || hasPages
      ? "UI routes and layouts live under the app/pages layer."
      : undefined,
    hasLib ? "Shared logic is centralized in the lib folder." : undefined,
    hasHooks ? "Reusable hooks encapsulate cross-cutting behavior." : undefined,
  ].filter(Boolean);

  const frontendBackend = hasApi
    ? "Frontend UI routes connect to backend API routes under app/api for analysis and data calls."
    : "Frontend UI routes coordinate with shared helpers and services for data access.";

  const requestFlow = hasApi
    ? "A UI action triggers a request to an app/api route, which executes analysis logic and returns structured results for rendering."
    : "A UI action triggers shared logic in hooks/lib, then the UI renders structured results.";

  return {
    structure: structureParts.join(" ") || "The repository is organized into feature-focused folders with shared helpers.",
    frontendBackend,
    requestFlow,
  };
}

function buildExecutionFlow(
  files: string[],
  startHere: OnboardingGuide["startHere"],
): OnboardingGuide["keyExecutionFlow"] {
  const steps: OnboardingGuide["keyExecutionFlow"] = [];
  const pageFile = files.find((file) => /(app|src\/app)\/page\.(t|j)sx?$/i.test(file));
  const apiRoute = files.find((file) => /(app|src\/app)\/api\/.+\/route\.(t|j)s$/i.test(file));
  const analysisHook = files.find((file) => /hooks\/use-analysis\.(t|j)sx?$/i.test(file));
  const analyzerPanel = files.find((file) => /components\/repo-analyzer\/index\.(t|j)sx?$/i.test(file));

  if (pageFile || startHere[0]) {
    steps.push({
      step: "User enters the app flow",
      description:
        "Start from the main UI entry point to see how analysis is triggered and state is initialized.",
      files: [pageFile || startHere[0].path].filter(Boolean),
    });
  }

  if (apiRoute) {
    steps.push({
      step: "Analysis request hits the API route",
      description:
        "The API route assembles repository context and returns the AI analysis payload.",
      files: [apiRoute],
    });
  }

  if (analysisHook || analyzerPanel) {
    steps.push({
      step: "Results are parsed and rendered",
      description:
        "Streaming output is parsed into structured state and rendered in the analyzer UI.",
      files: [analysisHook, analyzerPanel].filter(Boolean),
    });
  }

  return steps.length > 0
    ? steps
    : [
        {
          step: "Review core modules",
          description:
            "Trace how the repository is structured and how key modules connect.",
          files: startHere.slice(0, 2).map((item) => item.path),
        },
      ];
}

function buildContributorGuide(
  topDirs: string[],
  startHere: OnboardingGuide["startHere"],
): OnboardingGuide["contributorGuide"] {
  const safeAreas = new Set<string>();
  if (topDirs.some((dir) => /docs?/i.test(dir))) safeAreas.add("Documentation");
  safeAreas.add("Small UI components");
  safeAreas.add("Tests");
  safeAreas.add("Configuration comments");

  return {
    whereToBegin:
      startHere.length > 0
        ? `Begin with ${startHere[0].path} and follow the flow into the analysis pipeline.`
        : "Begin by scanning the repository structure and the main entry points.",
    safeAreas: Array.from(safeAreas),
    firstTasks: [
      "Refine a UI component or layout without touching core logic",
      "Add a focused test or small documentation improvement",
    ],
  };
}

function buildFallbackArchitecture(
  fileTree: FileNode[] | undefined,
  techStack: string[],
): ArchitectureComponent[] {
  const files = flattenFileTree(fileTree, 200);
  const components: ArchitectureComponent[] = [];
  const hasFrontend = files.some((file) => /(app|src\/app|components)\//i.test(file));
  const hasBackend = files.some((file) => /(app|src\/app)\/api\//i.test(file));
  const hasDatabase = files.some((file) => /(prisma|db|database)\//i.test(file));

  if (hasFrontend) {
    components.push({
      id: "frontend-ui",
      name: "Frontend UI",
      type: "frontend",
      description: "Routes, pages, and shared components that drive the user experience.",
      technologies: techStack.slice(0, 2),
      connections: hasBackend ? ["backend-api"] : [],
    });
  }

  if (hasBackend) {
    components.push({
      id: "backend-api",
      name: "Backend API",
      type: "backend",
      description: "API routes that assemble repository context and stream AI analysis.",
      technologies: techStack.slice(0, 2),
      connections: hasDatabase ? ["data-store"] : [],
    });
  }

  if (hasDatabase) {
    components.push({
      id: "data-store",
      name: "Data Store",
      type: "database",
      description: "Persistence layer used for caching or repository metadata.",
      technologies: techStack.slice(0, 1),
      connections: [],
    });
  }

  if (components.length === 0) {
    return [
      {
        id: "core-app",
        name: "Core Application",
        type: "service",
        description: "Primary application modules and shared utilities.",
        technologies: techStack.slice(0, 2),
        connections: [],
      },
    ];
  }

  return components;
}
