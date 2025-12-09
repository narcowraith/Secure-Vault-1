import { useState, useEffect, useRef } from "react";
import { ChevronUp, ChevronDown, Terminal, AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export interface LogEntry {
  id: string;
  timestamp: string;
  action: string;
  details?: string;
  type: "info" | "success" | "warning" | "error";
}

interface AuditLogProps {
  logs: LogEntry[];
  maxHeight?: number;
  collapsible?: boolean;
}

export default function AuditLog({
  logs,
  maxHeight = 200,
  collapsible = true,
}: AuditLogProps) {
  const [isExpanded, setIsExpanded] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [logs]);

  const getIcon = (type: LogEntry["type"]) => {
    switch (type) {
      case "success":
        return <CheckCircle2 className="w-3 h-3 text-primary" />;
      case "warning":
        return <AlertTriangle className="w-3 h-3 text-yellow-500" />;
      case "error":
        return <XCircle className="w-3 h-3 text-destructive" />;
      default:
        return <Info className="w-3 h-3 text-muted-foreground" />;
    }
  };

  const getTypeColor = (type: LogEntry["type"]) => {
    switch (type) {
      case "success":
        return "text-primary";
      case "warning":
        return "text-yellow-500";
      case "error":
        return "text-destructive";
      default:
        return "text-foreground";
    }
  };

  return (
    <div className="border border-border rounded-md overflow-hidden bg-card">
      <div
        className="flex items-center justify-between gap-4 px-3 py-2 bg-muted/30 border-b border-border cursor-pointer"
        onClick={() => collapsible && setIsExpanded(!isExpanded)}
      >
        <div className="flex items-center gap-2">
          <Terminal className="w-4 h-4 text-primary" />
          <span className="text-sm font-bold">AUDIT LOG</span>
          <Badge variant="secondary" className="text-xs">
            {logs.length}
          </Badge>
        </div>
        {collapsible && (
          <Button size="icon" variant="ghost" className="h-6 w-6">
            {isExpanded ? (
              <ChevronDown className="w-4 h-4" />
            ) : (
              <ChevronUp className="w-4 h-4" />
            )}
          </Button>
        )}
      </div>

      {isExpanded && (
        <div
          ref={scrollRef}
          className="overflow-y-auto font-mono text-xs"
          style={{ maxHeight }}
        >
          {logs.length === 0 ? (
            <div className="p-4 text-center text-muted-foreground">
              No activity recorded
            </div>
          ) : (
            <div className="divide-y divide-border/50">
              {logs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start gap-2 px-3 py-2 hover:bg-muted/20"
                >
                  <span className="flex-shrink-0 mt-0.5">{getIcon(log.type)}</span>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-muted-foreground">[{log.timestamp}]</span>
                      <span className={getTypeColor(log.type)}>{log.action}</span>
                    </div>
                    {log.details && (
                      <div className="text-muted-foreground mt-1 truncate">
                        {log.details}
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
