"use client";

import { useMemo, useState } from "react";
import { Sparkles, X } from "lucide-react";
import { AssistantPanel } from "@/components/assistant-panel";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";
import type { AnalysisResult } from "@/lib/types";

interface AssistantLauncherProps {
  result: Partial<AnalysisResult> | null;
  isEnabled: boolean;
}

export function AssistantLauncher({ result, isEnabled }: AssistantLauncherProps) {
  const [open, setOpen] = useState(false);

  const label = useMemo(() => {
    if (!isEnabled) return "Run analysis to unlock";
    return "AI Assistant";
  }, [isEnabled]);

  return (
    <>
      <div className="fixed bottom-6 right-6 z-40 flex flex-col items-end gap-2">
        <Badge
          variant="outline"
          className={cn(
            "border-border/60 bg-background/90 px-2 py-1 text-[11px] text-muted-foreground shadow-sm",
            isEnabled && "border-primary/30 text-primary",
          )}
        >
          {label}
        </Badge>
        <Button
          type="button"
          onClick={() => setOpen(true)}
          disabled={!isEnabled}
          className={cn(
            "h-12 w-12 rounded-full p-0 shadow-lg",
            "bg-gradient-to-br from-slate-900 via-slate-800 to-slate-950 text-white",
            "hover:from-slate-800 hover:via-slate-700 hover:to-slate-900",
          )}
        >
          <Sparkles className="h-5 w-5" />
          <span className="sr-only">Open AI assistant</span>
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent
          className={cn(
            "max-w-[calc(100%-1.5rem)] p-0 sm:max-w-xl",
            "border-slate-800/80 bg-slate-950 text-slate-100",
            "shadow-2xl",
          )}
          showCloseButton={false}
        >
          <DialogHeader className="border-b border-slate-800/80 px-5 py-4">
            <div className="flex items-center justify-between gap-3">
              <div>
                <DialogTitle className="text-sm font-semibold text-slate-50">
                  AI Engineering Assistant
                </DialogTitle>
                <DialogDescription className="text-xs text-slate-400">
                  Repo-aware answers grounded in the current analysis.
                </DialogDescription>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={() => setOpen(false)}
                className="h-8 w-8 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </DialogHeader>

          <AssistantPanel
            result={result ?? {}}
            variant="dark"
            showHeader={false}
            className="border-0 bg-slate-950 text-slate-100 shadow-none"
            headerClassName="border-slate-800/80 bg-slate-900/40"
            contentClassName="bg-slate-950"
            heightClassName="h-[70vh] max-h-[640px]"
          />
        </DialogContent>
      </Dialog>
    </>
  );
}
