import { AlertTriangle } from "lucide-react";

export function ResearchBanner() {
  return (
    <div className="border-b border-amber-500/20 bg-amber-500/5 px-4 py-2 text-center text-xs text-amber-200/90">
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2">
        <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
        <span>
          <strong>Research Prototype Only:</strong> Not a certified medical device. Do not use for diagnosis or clinical decisions. Video is processed locally in your browser.
        </span>
      </div>
    </div>
  );
}

