import Groq from "groq-sdk";
import { checkRateLimit, getClientIP } from "../analyze/rate-limit";
import type { ErrorResponse } from "../analyze/types";
import type {
  ArchitectureComponent,
  DependencyEdge,
  DependencyNode,
  DataFlowEdge,
  DataFlowNode,
  KeyFolder,
  OnboardingGuide,
  Refactor,
} from "@/lib/types";

interface ChatRequest {
  question?: string;
  repoFullName?: string;
  context?: AssistantContext;
}

interface AssistantContext {
  repoFullName?: string;
  summary?: string;
  onboardingGuide?: Partial<OnboardingGuide>;
  keyFolders?: KeyFolder[];
  importantFiles?: Array<{ path: string; reason: string }>;
  architecture?: ArchitectureComponent[];
  dependencyGraph?: { nodes: DependencyNode[]; edges: DependencyEdge[] };
  dataFlow?: { nodes: DataFlowNode[]; edges: DataFlowEdge[] };
  refactors?: Refactor[];
  repoStructure?: { topLevel: string[]; files: string[] };
}

interface ChatResponse {
  answer: string;
  followUps: string[];
}

const MAX_QUESTION_LENGTH = 800;
const MAX_CONTEXT_CHARS = 9000;
const DEFAULT_FOLLOW_UPS = [
  "Show related files",
  "What breaks if I change this?",
  "Where is this imported?",
  "What should I read next?",
];

export async function POST(request: Request) {
  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return Response.json(
      { error: "Server is not properly configured." } satisfies ErrorResponse,
      { status: 503 },
    );
  }

  const clientIP = getClientIP(request);
  const rateLimit = checkRateLimit(clientIP);
  if (!rateLimit.allowed) {
    return Response.json(
      { error: "Too many requests. Please try again shortly." } satisfies ErrorResponse,
      { status: 429, headers: { "Retry-After": "60" } },
    );
  }

  let body: ChatRequest;
  try {
    body = (await request.json()) as ChatRequest;
  } catch {
    return Response.json(
      { error: "Invalid request body." } satisfies ErrorResponse,
      { status: 400 },
    );
  }

  const question = body.question?.trim();
  if (!question) {
    return Response.json(
      { error: "Question is required." } satisfies ErrorResponse,
      { status: 400 },
    );
  }

  if (question.length > MAX_QUESTION_LENGTH) {
    return Response.json(
      { error: "Question is too long." } satisfies ErrorResponse,
      { status: 400 },
    );
  }

  const context = body.context ?? {};
  const repoFullName = body.repoFullName || context.repoFullName || "this repository";

  const prompt = buildPrompt(question, repoFullName, context);

  const groq = new Groq({ apiKey });
  const completion = await groq.chat.completions.create({
    model: "llama-3.3-70b-versatile",
    messages: [{ role: "user", content: prompt }],
    temperature: 0.2,
    max_tokens: 700,
  });
  const responseText = completion.choices[0]?.message?.content ?? "";

  const parsed = safeParseJson(responseText);

  const answer =
    parsed?.answer?.trim() ||
    responseText
        .replace(/```json/g, "")
        .replace(/```/g, "")
        .trim() ||
    "I could not generate a repository-aware answer right now.";
  const followUps = normalizeFollowUps(parsed?.followUps) ||
    buildFallbackFollowUps(question, context) ||
    DEFAULT_FOLLOW_UPS;

  return Response.json({ answer, followUps } satisfies ChatResponse);
}

function buildPrompt(question: string, repoFullName: string, context: AssistantContext): string {
  const contextBlock = formatContext(context);

  return [
    "You are CodeAtlas, an elite senior software engineer helping developers understand unfamiliar repositories quickly. You provide concise, practical, architecture-aware answers grounded in the repository context. Always mention relevant files, modules, request flow, dependencies, or engineering tradeoffs when possible.",
    "Answer the question using the repository context below.",
    "Rules:",
    "- Reference concrete file paths or modules when possible.",
    "- Explain architectural impact and dependencies.",
    "- If the answer is uncertain, say what is missing and suggest where to look.",
    "- Keep the response concise but practical.",
    '- Prefer returning JSON with keys "answer" and "followUps", but if JSON formatting fails, still provide a clear repository-aware engineering answer.',
    "",
    `Repository: ${repoFullName}`,
    "",
    "Context:",
    contextBlock,
    "",
    `Question: ${question}`,
  ].join("\n");
}

function formatContext(context: AssistantContext): string {
  const lines: string[] = [];

  if (context.summary) {
    lines.push(`Summary: ${context.summary}`);
  }

  if (context.repoStructure?.topLevel?.length) {
    lines.push(`Top-level folders: ${context.repoStructure.topLevel.join(", ")}`);
  }

  if (context.onboardingGuide) {
    const startHere = context.onboardingGuide.startHere?.map((item) => item.path).slice(0, 6);
    if (startHere && startHere.length > 0) {
      lines.push(`Start here: ${startHere.join(", ")}`);
    }
    const overview = context.onboardingGuide.architectureOverview;
    if (overview?.structure) {
      lines.push(`Architecture overview: ${overview.structure}`);
    }
    if (overview?.requestFlow) {
      lines.push(`Execution flow: ${overview.requestFlow}`);
    }
  }

  if (context.importantFiles && context.importantFiles.length > 0) {
    const important = context.importantFiles
      .slice(0, 10)
      .map((item) => `${item.path} (${item.reason})`)
      .join("; ");
    lines.push(`Important files: ${important}`);
  }

  if (context.keyFolders && context.keyFolders.length > 0) {
    const folders = context.keyFolders
      .map((folder) => `${folder.name} - ${folder.description}`)
      .join("; ");
    lines.push(`Key folders: ${folders}`);
  }

  if (context.architecture && context.architecture.length > 0) {
    const architecture = context.architecture
      .slice(0, 8)
      .map((item) => `${item.name} (${item.type}) -> ${item.connections.join(", ")}`)
      .join("; ");
    lines.push(`Architecture components: ${architecture}`);
  }

  if (context.dependencyGraph?.nodes?.length) {
    const deps = context.dependencyGraph.nodes
      .slice(0, 10)
      .map((node) => node.label)
      .join(", ");
    lines.push(`Dependency graph nodes: ${deps}`);
  }

  if (context.dataFlow?.nodes?.length) {
    const flow = context.dataFlow.nodes
      .slice(0, 8)
      .map((node) => node.name)
      .join(", ");
    lines.push(`Data flow nodes: ${flow}`);
  }

  if (context.refactors && context.refactors.length > 0) {
    const refactorHints = context.refactors
      .slice(0, 5)
      .map((refactor) => `${refactor.title}: ${refactor.description}`)
      .join("; ");
    lines.push(`Refactor suggestions: ${refactorHints}`);
  }

  if (context.repoStructure?.files?.length) {
    const fileList = context.repoStructure.files.slice(0, 18).join(", ");
    lines.push(`Sample files: ${fileList}`);
  }

  const payload = lines.join("\n");
  if (!payload) {
    return "No analysis context is available. Respond with best-effort guidance and ask for missing details.";
  }

  return truncate(payload, MAX_CONTEXT_CHARS);
}

function safeParseJson(text: string): { answer?: string; followUps?: string[] } | null {
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

function normalizeFollowUps(followUps?: string[]): string[] | null {
  if (!followUps) return null;
  const cleaned = followUps
    .map((item) => item.trim())
    .filter(Boolean)
    .slice(0, 6);
  return cleaned.length > 0 ? cleaned : null;
}

function buildFallbackFollowUps(
  question: string,
  context: AssistantContext,
): string[] | null {
  const suggestions = [...DEFAULT_FOLLOW_UPS];

  if (context.onboardingGuide?.startHere?.length) {
    suggestions.unshift("What should I read next?");
  }

  if (question.toLowerCase().includes("rate")) {
    suggestions.unshift("Where is request handling implemented?");
  }

  if (question.toLowerCase().includes("auth")) {
    suggestions.unshift("Which files handle authentication?");
  }

  return Array.from(new Set(suggestions)).slice(0, 5);
}

function truncate(value: string, maxLength: number): string {
  if (value.length <= maxLength) return value;
  return `${value.slice(0, maxLength)}...`;
}
