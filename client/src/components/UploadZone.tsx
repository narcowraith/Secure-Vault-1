import { useState, useCallback } from "react";
import { Upload, File, X, Lock, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";

interface UploadingFile {
  id: string;
  name: string;
  size: number;
  progress: number;
  status: "encrypting" | "uploading" | "complete" | "error";
}

interface UploadZoneProps {
  onUpload?: (files: File[]) => void;
}

export default function UploadZone({ onUpload }: UploadZoneProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [uploadingFiles, setUploadingFiles] = useState<UploadingFile[]>([]);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const simulateUpload = async (file: File) => {
    const id = Math.random().toString(36).substr(2, 9);
    
    // Add to list
    setUploadingFiles((prev) => [
      ...prev,
      { id, name: file.name, size: file.size, progress: 0, status: "encrypting" },
    ]);

    // todo: remove mock functionality - Simulate encryption
    await new Promise((r) => setTimeout(r, 1000));
    setUploadingFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, status: "uploading", progress: 30 } : f))
    );

    // Simulate upload progress
    for (let p = 30; p <= 100; p += 10) {
      await new Promise((r) => setTimeout(r, 200));
      setUploadingFiles((prev) =>
        prev.map((f) => (f.id === id ? { ...f, progress: p } : f))
      );
    }

    // Mark complete
    setUploadingFiles((prev) =>
      prev.map((f) => (f.id === id ? { ...f, status: "complete", progress: 100 } : f))
    );
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    
    const files = Array.from(e.dataTransfer.files);
    onUpload?.(files);
    files.forEach(simulateUpload);
  }, [onUpload]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    onUpload?.(files);
    files.forEach(simulateUpload);
  };

  const removeFile = (id: string) => {
    setUploadingFiles((prev) => prev.filter((f) => f.id !== id));
  };

  const formatSize = (bytes: number) => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  return (
    <div className="space-y-4">
      <div
        data-testid="upload-dropzone"
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`
          border-2 border-dashed rounded-md p-8
          transition-all duration-200
          ${isDragging 
            ? "border-primary bg-primary/10 scale-[1.02]" 
            : "border-border hover:border-primary/50"
          }
        `}
      >
        <div className="flex flex-col items-center justify-center text-center space-y-4">
          <div className={`p-4 rounded-full ${isDragging ? "bg-primary/20" : "bg-muted"}`}>
            <Upload className={`w-8 h-8 ${isDragging ? "text-primary" : "text-muted-foreground"}`} />
          </div>
          
          <div className="space-y-2">
            <p className="text-sm font-mono">
              {isDragging ? (
                <span className="text-primary terminal-glow">DROP FILES TO ENCRYPT...</span>
              ) : (
                <>
                  <span className="text-foreground">DRAG FILES HERE</span>
                  <span className="text-muted-foreground"> or </span>
                </>
              )}
            </p>
            
            {!isDragging && (
              <label>
                <input
                  type="file"
                  data-testid="input-file-upload"
                  multiple
                  className="hidden"
                  onChange={handleFileSelect}
                />
                <Button variant="outline" asChild>
                  <span className="cursor-pointer">[SELECT FILES]</span>
                </Button>
              </label>
            )}
          </div>

          <p className="text-xs text-muted-foreground font-mono">
            Files encrypted with AES-256-GCM before storage
          </p>
        </div>
      </div>

      {uploadingFiles.length > 0 && (
        <div className="space-y-2 border border-border rounded-md p-4 bg-card">
          <div className="text-xs text-muted-foreground font-mono mb-3">
            {">"} UPLOAD QUEUE ({uploadingFiles.filter(f => f.status !== "complete").length} pending)
          </div>
          
          {uploadingFiles.map((file) => (
            <div
              key={file.id}
              className="flex items-center gap-3 p-2 bg-background rounded-md border border-border"
            >
              <File className="w-4 h-4 text-muted-foreground flex-shrink-0" />
              
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span className="text-sm truncate font-mono">{file.name}</span>
                  <span className="text-xs text-muted-foreground flex-shrink-0">
                    {formatSize(file.size)}
                  </span>
                </div>
                
                <div className="flex items-center gap-2">
                  <Progress value={file.progress} className="h-1 flex-1" />
                  <span className="text-xs font-mono w-16 text-right">
                    {file.status === "encrypting" && (
                      <span className="text-yellow-500 flex items-center gap-1">
                        <Lock className="w-3 h-3" />
                        ENC
                      </span>
                    )}
                    {file.status === "uploading" && (
                      <span className="text-primary">{file.progress}%</span>
                    )}
                    {file.status === "complete" && (
                      <span className="text-primary flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3" />
                        DONE
                      </span>
                    )}
                    {file.status === "error" && (
                      <span className="text-destructive">ERR</span>
                    )}
                  </span>
                </div>
              </div>

              {file.status === "complete" && (
                <Button
                  size="icon"
                  variant="ghost"
                  onClick={() => removeFile(file.id)}
                >
                  <X className="w-4 h-4" />
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
