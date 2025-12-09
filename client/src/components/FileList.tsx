import { useState } from "react";
import { File, Folder, Lock, Download, Trash2, Eye, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export interface FileItem {
  id: string;
  name: string;
  encryptedName: string;
  size: number;
  type: "file" | "folder";
  modified: string;
  encrypted: boolean;
}

interface FileListProps {
  files: FileItem[];
  currentPath?: string;
  onDownload?: (file: FileItem) => void;
  onDelete?: (file: FileItem) => void;
  onView?: (file: FileItem) => void;
  onNavigate?: (path: string) => void;
}

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

export default function FileList({
  files,
  currentPath = "/vault",
  onDownload,
  onDelete,
  onView,
  onNavigate,
}: FileListProps) {
  const [deleteFile, setDeleteFile] = useState<FileItem | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);

  const handleDelete = () => {
    if (deleteFile) {
      onDelete?.(deleteFile);
      setDeleteFile(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-sm text-muted-foreground font-mono">
        <span className="text-primary">root@vault-7:</span>
        <span>{currentPath}</span>
        <span className="text-primary">$</span>
        <span>ls -la</span>
      </div>

      <div className="border border-border rounded-md overflow-hidden">
        <div className="grid grid-cols-12 gap-2 p-3 bg-card text-xs text-muted-foreground border-b border-border font-bold">
          <div className="col-span-1">TYPE</div>
          <div className="col-span-4">FILENAME</div>
          <div className="col-span-2">SIZE</div>
          <div className="col-span-2">MODIFIED</div>
          <div className="col-span-1">STATUS</div>
          <div className="col-span-2 text-right">ACTIONS</div>
        </div>

        <div className="divide-y divide-border">
          {files.length === 0 ? (
            <div className="p-8 text-center text-muted-foreground">
              <Folder className="w-12 h-12 mx-auto mb-4 opacity-50" />
              <p className="text-sm">Directory empty. Upload files to begin.</p>
            </div>
          ) : (
            files.map((file) => (
              <div
                key={file.id}
                data-testid={`file-row-${file.id}`}
                className="grid grid-cols-12 gap-2 p-3 text-sm hover-elevate items-center"
                onMouseEnter={() => setHoveredId(file.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                <div className="col-span-1">
                  {file.type === "folder" ? (
                    <Folder className="w-4 h-4 text-primary" />
                  ) : (
                    <File className="w-4 h-4 text-muted-foreground" />
                  )}
                </div>
                <div className="col-span-4 truncate">
                  <span className="font-mono">{file.name}</span>
                  {hoveredId === file.id && (
                    <div className="text-xs text-muted-foreground truncate mt-1">
                      {file.encryptedName}
                    </div>
                  )}
                </div>
                <div className="col-span-2 text-muted-foreground font-mono">
                  {file.type === "folder" ? "--" : formatFileSize(file.size)}
                </div>
                <div className="col-span-2 text-muted-foreground font-mono text-xs">
                  {file.modified}
                </div>
                <div className="col-span-1">
                  {file.encrypted && (
                    <Badge variant="secondary" className="text-xs">
                      <Lock className="w-3 h-3" />
                    </Badge>
                  )}
                </div>
                <div className="col-span-2 flex justify-end gap-1">
                  <div
                    className="flex gap-1"
                    style={{ visibility: hoveredId === file.id ? "visible" : "hidden" }}
                  >
                    {file.type === "folder" ? (
                      <Button
                        data-testid={`button-open-${file.id}`}
                        size="icon"
                        variant="ghost"
                        onClick={() => onNavigate?.(currentPath + "/" + file.name)}
                      >
                        <ChevronRight className="w-4 h-4" />
                      </Button>
                    ) : (
                      <>
                        <Button
                          data-testid={`button-view-${file.id}`}
                          size="icon"
                          variant="ghost"
                          onClick={() => onView?.(file)}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                        <Button
                          data-testid={`button-download-${file.id}`}
                          size="icon"
                          variant="ghost"
                          onClick={() => onDownload?.(file)}
                        >
                          <Download className="w-4 h-4" />
                        </Button>
                      </>
                    )}
                    <Button
                      data-testid={`button-delete-${file.id}`}
                      size="icon"
                      variant="ghost"
                      onClick={() => setDeleteFile(file)}
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="p-2 bg-card border-t border-border text-xs text-muted-foreground flex justify-between">
          <span>{files.length} item(s)</span>
          <span>
            Total: {formatFileSize(files.reduce((acc, f) => acc + (f.type === "file" ? f.size : 0), 0))}
          </span>
        </div>
      </div>

      <AlertDialog open={!!deleteFile} onOpenChange={() => setDeleteFile(null)}>
        <AlertDialogContent className="ascii-box">
          <AlertDialogHeader>
            <AlertDialogTitle className="terminal-glow">CONFIRM DELETION</AlertDialogTitle>
            <AlertDialogDescription className="font-mono text-sm">
              This action cannot be undone. The encrypted file will be permanently deleted from the vault.
              <div className="mt-4 p-2 bg-card border border-border rounded-md">
                <span className="text-destructive">rm -rf</span>{" "}
                <span className="text-foreground">{deleteFile?.name}</span>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="button-cancel-delete">
              [CANCEL]
            </AlertDialogCancel>
            <AlertDialogAction
              data-testid="button-confirm-delete"
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground"
            >
              [CONFIRM DELETE]
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
