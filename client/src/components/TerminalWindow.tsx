import { useState, useEffect } from "react";

interface TerminalWindowProps {
  title?: string;
  children: React.ReactNode;
  className?: string;
  showControls?: boolean;
}

export default function TerminalWindow({
  title = "VAULT-7",
  children,
  className = "",
  showControls = true,
}: TerminalWindowProps) {
  return (
    <div className={`ascii-box rounded-md overflow-hidden ${className}`}>
      <div className="flex items-center justify-between gap-4 px-4 py-2 border-b border-border bg-card">
        <div className="flex items-center gap-2">
          {showControls && (
            <div className="flex items-center gap-1">
              <div className="w-3 h-3 rounded-full bg-destructive" />
              <div className="w-3 h-3 rounded-full bg-yellow-500" />
              <div className="w-3 h-3 rounded-full bg-primary" />
            </div>
          )}
        </div>
        <span className="text-sm font-bold terminal-glow">{title}</span>
        <div className="w-16" />
      </div>
      <div className="p-4 bg-background">{children}</div>
    </div>
  );
}

interface TerminalLineProps {
  prompt?: string;
  command?: string;
  output?: string;
  timestamp?: string;
  type?: "info" | "success" | "error" | "warning";
}

export function TerminalLine({
  prompt = ">",
  command,
  output,
  timestamp,
  type = "info",
}: TerminalLineProps) {
  const typeColors = {
    info: "text-foreground",
    success: "text-primary",
    error: "text-destructive",
    warning: "text-yellow-500",
  };

  return (
    <div className="font-mono text-sm">
      {timestamp && (
        <span className="text-muted-foreground mr-2">[{timestamp}]</span>
      )}
      {command && (
        <div className="flex items-center gap-2">
          <span className="text-primary">{prompt}</span>
          <span className={typeColors[type]}>{command}</span>
        </div>
      )}
      {output && (
        <div className={`ml-4 ${typeColors[type]}`}>{output}</div>
      )}
    </div>
  );
}

export function BlinkingCursor() {
  return <span className="cursor-blink text-primary">_</span>;
}

export function TerminalLoader({ text = "PROCESSING" }: { text?: string }) {
  const [dots, setDots] = useState("");

  useEffect(() => {
    const interval = setInterval(() => {
      setDots((prev) => (prev.length >= 3 ? "" : prev + "."));
    }, 500);
    return () => clearInterval(interval);
  }, []);

  return (
    <span className="text-primary terminal-glow">
      {text}{dots}
    </span>
  );
}
