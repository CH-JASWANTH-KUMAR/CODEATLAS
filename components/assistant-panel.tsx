"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Sparkles, SendHorizontal, MessageSquare, Lightbulb } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { MAX_CHAT_MESSAGES } from "@/lib/constants";
import type {
  AnalysisResult,
  OnboardingGuide,
  ArchitectureComponent,
  DependencyEdge,
  DependencyNode,
  Refactor,
  DataFlowNode,
  DataFlowEdge,
  KeyFolder,
  FileNode,
} from "@/lib/types";

interface AssistantPanelProps {
  result: Partial<AnalysisResult>;
  variant?: "default" | "dark";
  showHeader?: boolean;
  className?: string;
  headerClassName?: string;
  contentClassName?: string;
  heightClassName?: string;
}

type MessageRole = "user" | "assistant";

interface ChatMessage {
  id: string;
  role: MessageRole;
  content: string;
}

interface AssistantContextPayload {
  repoFullName?: string;
  summary?: string;
  onboardingGuide?: Partial<OnboardingGuide>;
  keyFolders?: KeyFolder[];
  importantFiles?: Array<{ path: string; reason: string }>;
  architecture?: ArchitectureComponent[];
  dependencyGraph?: { nodes: DependencyNode[]; edges: DependencyEdge[] };
  dataFlow?: { nodes: DataFlowNode[]; edges: DataFlowEdge[] };
  refactors?: Refactor[];
  repoStructure?: {
    topLevel: string[];
    files: string[];
  };
}

const DEFAULT_SUGGESTIONS = [
  "Where is authentication handled?",
  "Which files are safest for beginners?",
  "How does request flow work?",
  "Where should I add rate limiting?",
  "What breaks if I remove this module?",
];

export function AssistantPanel({
  result,
  variant = "default",
  showHeader = true,
  className,
  headerClassName,
  contentClassName,
  heightClassName,
}: AssistantPanelProps) {
  const isDark = variant === "dark";
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<string[]>(DEFAULT_SUGGESTIONS);

  const scrollRef = useRef<HTMLDivElement | null>(null);
  const typingTimerRef = useRef<number | null>(null);
  const repoKeyRef = useRef<string | null>(null);

  const repoFullName = result.metadata?.fullName;

  const assistantContext = useMemo(
    () => buildAssistantContext(result),
    [result],
  );

  useEffect(() => {
    if (!repoFullName) return;
    if (repoKeyRef.current === repoFullName) return;

    repoKeyRef.current = repoFullName;
    setMessages([
      {
        id: "greeting",
        role: "assistant",
        content: buildGreeting(result),
      },
    ]);
    setSuggestions(DEFAULT_SUGGESTIONS);
    setError(null);
  }, [repoFullName, result]);

  useEffect(() => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages, isSending]);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) {
        window.clearInterval(typingTimerRef.current);
      }
    };
  }, []);

  const handleSend = async (question?: string) => {
    const messageText = (question ?? input).trim();
    if (!messageText || isSending) return;

    setError(null);
    setInput("");

    appendMessage({ role: "user", content: messageText });
    setIsSending(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: messageText,
          repoFullName,
          context: assistantContext,
        }),
      });

      if (!response.ok) {
        const payload = await response.json().catch(() => ({}));
        throw new Error(payload?.error || "Unable to reach the assistant.");
      }

      const payload = (await response.json()) as {
        answer?: string;
        followUps?: string[];
      };

      const answerText = payload.answer?.trim() ||
        "I could not generate a full answer. Try asking in a more specific way.";

      const assistantId = `assistant-${Date.now()}`;
      appendMessage({ id: assistantId, role: "assistant", content: "" });
      animateAssistantReply(assistantId, answerText);

      if (payload.followUps && payload.followUps.length > 0) {
        setSuggestions(payload.followUps.slice(0, 6));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Assistant request failed.");
    } finally {
      setIsSending(false);
    }
  };

  const appendMessage = (message: Omit<ChatMessage, "id"> & { id?: string }) => {
    setMessages((prev) => {
      const next = [
        ...prev,
        {
          id: message.id ?? `msg-${Date.now()}-${Math.random()}`,
          role: message.role,
          content: message.content,
        },
      ];
      if (next.length > MAX_CHAT_MESSAGES) {
        return next.slice(next.length - MAX_CHAT_MESSAGES);
      }
      return next;
    });
  };

  const animateAssistantReply = (messageId: string, text: string) => {
    if (typingTimerRef.current) {
      window.clearInterval(typingTimerRef.current);
    }

    let index = 0;
    const step = Math.max(2, Math.ceil(text.length / 120));

    typingTimerRef.current = window.setInterval(() => {
      index = Math.min(text.length, index + step);
      const partial = text.slice(0, index);
      setMessages((prev) =>
        prev.map((msg) => (msg.id === messageId ? { ...msg, content: partial } : msg)),
      );
      if (index >= text.length && typingTimerRef.current) {
        window.clearInterval(typingTimerRef.current);
        typingTimerRef.current = null;
      }
    }, 18);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      handleSend();
    }
  };

  const canChat = Boolean(repoFullName || assistantContext.repoStructure?.files?.length);

  return (
    <Card
      className={cn(
        "relative border-border/60 bg-background/95 shadow-sm",
        isDark && "border-slate-800/80 bg-slate-950 text-slate-100",
        className,
      )}
    >
      {showHeader && (
        <CardHeader
          className={cn(
            "border-b border-border/50 bg-muted/20",
            isDark && "border-slate-800/80 bg-slate-900/50",
            headerClassName,
          )}
        >
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="rounded-md bg-primary/10 p-1.5">
                <Sparkles className="h-4 w-4 text-primary" />
              </span>
              <CardTitle className={cn("text-sm font-semibold", isDark && "text-slate-50")}
              >
                AI Engineering Assistant
              </CardTitle>
            </div>
            <Badge
              variant="outline"
              className={cn("text-xs", isDark && "border-slate-700 text-slate-200")}
            >
              Demo
            </Badge>
          </div>
          <p className={cn("text-xs text-muted-foreground", isDark && "text-slate-400")}>
            Ask repo-specific questions and get architectural guidance grounded in this analysis.
          </p>
        </CardHeader>
      )}
      <CardContent
        className={cn(
          "flex flex-col gap-4 p-4",
          heightClassName ?? "h-[560px]",
          contentClassName,
        )}
      >
        <div
          ref={scrollRef}
          className={cn(
            "flex-1 space-y-4 overflow-y-auto rounded-lg border border-border/50 bg-muted/10 p-3",
            isDark && "border-slate-800/80 bg-slate-900/40",
          )}
        >
          {messages.length === 0 && (
            <div
              className={cn(
                "flex h-full flex-col items-center justify-center text-center text-sm text-muted-foreground",
                isDark && "text-slate-400",
              )}
            >
              <MessageSquare
                className={cn("mb-3 h-6 w-6 text-muted-foreground/60", isDark && "text-slate-500")}
              />
              <p>Run an analysis to unlock repo-aware assistance.</p>
            </div>
          )}

          {messages.map((message) => (
            <div
              key={message.id}
              className={cn(
                "rounded-lg border border-border/40 p-3",
                message.role === "user"
                  ? "bg-primary/10 text-foreground"
                  : "bg-background",
                isDark &&
                  (message.role === "user"
                    ? "border-slate-700/80 bg-slate-800/70 text-slate-100"
                    : "border-slate-800/80 bg-slate-950 text-slate-100"),
              )}
            >
              <div
                className={cn(
                  "mb-1 flex items-center gap-2 text-xs font-medium text-muted-foreground",
                  isDark && "text-slate-400",
                )}
              >
                {message.role === "user" ? "You" : "Assistant"}
              </div>
              <div className={cn("space-y-3 text-sm text-foreground", isDark && "text-slate-100")}>
                {renderMarkdown(message.content)}
              </div>
            </div>
          ))}

          {isSending && (
            <div
              className={cn(
                "rounded-lg border border-border/40 bg-background p-3 text-sm text-muted-foreground",
                isDark && "border-slate-800/80 bg-slate-950 text-slate-400",
              )}
            >
              Thinking through the repository context...
            </div>
          )}
        </div>

        {error && (
          <div
            className={cn(
              "rounded-md border border-destructive/30 bg-destructive/5 p-2 text-xs text-destructive",
              isDark && "border-rose-500/30 bg-rose-500/10 text-rose-200",
            )}
          >
            {error}
          </div>
        )}

        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {suggestions.slice(0, 5).map((suggestion) => (
              <Button
                key={suggestion}
                type="button"
                variant="secondary"
                size="sm"
                disabled={isSending}
                onClick={() => handleSend(suggestion)}
                className={cn(
                  "h-7 gap-1.5 rounded-full text-xs",
                  isDark && "bg-slate-800 text-slate-100 hover:bg-slate-700",
                )}
              >
                <Lightbulb className="h-3.5 w-3.5" />
                {suggestion}
              </Button>
            ))}
          </div>
          <div className="flex items-end gap-2">
            <textarea
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                canChat
                  ? "Ask about architecture, dependencies, or safe changes..."
                  : "Run an analysis to enable chat."
              }
              disabled={!canChat || isSending}
              rows={2}
              className={cn(
                "min-h-[64px] w-full resize-none rounded-lg border border-border/60 bg-background px-3 py-2 text-sm shadow-sm outline-none",
                "focus-visible:border-ring focus-visible:ring-ring/40 focus-visible:ring-[3px]",
                "disabled:cursor-not-allowed disabled:opacity-60",
                isDark &&
                  "border-slate-700 bg-slate-900 text-slate-100 placeholder:text-slate-500 focus-visible:border-slate-500 focus-visible:ring-slate-500/40",
              )}
            />
            <Button
              type="button"
              onClick={() => handleSend()}
              disabled={!canChat || isSending || !input.trim()}
              className={cn(
                "h-10 px-3",
                isDark && "bg-slate-100 text-slate-900 hover:bg-white",
              )}
            >
              <SendHorizontal className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function buildGreeting(result: Partial<AnalysisResult>): string {
  if (!result.metadata) {
    return "Analyze a repository to unlock contextual engineering guidance.";
  }

  const name = result.metadata.fullName || result.metadata.name || "this repository";
  const summary = result.summary ? `Summary: ${result.summary}` : "";
  const onboarding = result.onboardingGuide?.startHere?.[0]?.path;
  const intro = onboarding
    ? `Start with ${onboarding} to trace the main flow.`
    : "Ask me about architecture, execution flow, or safe changes.";

  return `I can help you navigate ${name} like a senior engineer. ${intro} ${summary}`.trim();
}

function buildAssistantContext(result: Partial<AnalysisResult>): AssistantContextPayload {
  const onboardingGuide = result.onboardingGuide;
  const importantFiles = [
    ...(onboardingGuide?.startHere ?? []),
    ...(onboardingGuide?.criticalFiles ?? []),
  ].slice(0, 10);

  return {
    repoFullName: result.metadata?.fullName,
    summary: result.summary,
    onboardingGuide,
    keyFolders: result.keyFolders?.slice(0, 8),
    importantFiles,
    architecture: result.architecture?.slice(0, 12),
    dependencyGraph: result.dependencyGraph
      ? {
          nodes: result.dependencyGraph.nodes.slice(0, 15),
          edges: result.dependencyGraph.edges.slice(0, 25),
        }
      : undefined,
    dataFlow: result.dataFlow
      ? {
          nodes: result.dataFlow.nodes.slice(0, 12),
          edges: result.dataFlow.edges.slice(0, 20),
        }
      : undefined,
    refactors: result.refactors?.slice(0, 6),
    repoStructure: summarizeFileTree(result.fileTree),
  };
}

function summarizeFileTree(fileTree?: FileNode[]): { topLevel: string[]; files: string[] } {
  if (!fileTree || fileTree.length === 0) {
    return { topLevel: [], files: [] };
  }

  const topLevel = fileTree
    .filter((node) => node.type === "directory")
    .map((node) => node.name)
    .filter(Boolean)
    .slice(0, 12);

  const files: string[] = [];
  const stack = [...fileTree];
  while (stack.length > 0 && files.length < 80) {
    const node = stack.shift();
    if (!node) break;
    if (node.type === "file") {
      files.push(node.path);
    }
    if (node.children) {
      stack.push(...node.children);
    }
  }

  return { topLevel, files };
}

function renderMarkdown(text: string) {
  if (!text) return <p className="text-sm text-muted-foreground">...</p>;

  const segments = text.split(/```/g);

  return segments.map((segment, index) => {
    const isCode = index % 2 === 1;
    if (isCode) {
      const [firstLine, ...rest] = segment.split("\n");
      const code = rest.join("\n").trim() || firstLine.trim();
      return (
        <pre
          key={`code-${index}`}
          className="overflow-x-auto rounded-md bg-muted/60 p-3 text-xs text-foreground"
        >
          <code>{code}</code>
        </pre>
      );
    }

    return segment
      .split(/\n\n+/)
      .filter(Boolean)
      .map((paragraph, paragraphIndex) => (
        <p key={`text-${index}-${paragraphIndex}`} className="whitespace-pre-wrap">
          {paragraph.trim()}
        </p>
      ));
  });
}
