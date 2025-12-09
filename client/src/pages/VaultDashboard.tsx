import { useState } from "react";
import Header from "@/components/Header";
import FileList, { FileItem } from "@/components/FileList";
import UploadZone from "@/components/UploadZone";
import AuditLog, { LogEntry } from "@/components/AuditLog";
import StatusBar from "@/components/StatusBar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { FolderOpen, Upload, Terminal } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";

interface EncryptedFile {
  id: number;
  userId: number;
  originalName: string;
  encryptedName: string;
  mimeType: string;
  size: number;
  iv: string;
  salt: string;
  encryptedData: string;
  createdAt: string;
}

interface VaultDashboardProps {
  username?: string;
  onLogout?: () => void;
}

export default function VaultDashboard({
  username = "operator",
  onLogout,
}: VaultDashboardProps) {
  const [currentPath, setCurrentPath] = useState("/vault");
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("files");
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: "init",
      timestamp: new Date().toLocaleTimeString("en-US", { hour12: false }),
      action: "SESSION_INITIALIZED",
      details: "Secure session established with FIDO2 authentication",
      type: "success",
    },
  ]);

  const { data: apiFiles = [], isLoading } = useQuery<EncryptedFile[]>({
    queryKey: ["/api/files"],
  });

  const files: FileItem[] = apiFiles.map((f) => ({
    id: String(f.id),
    name: f.originalName,
    encryptedName: f.encryptedName,
    size: f.size,
    type: "file" as const,
    modified: f.createdAt ? new Date(f.createdAt).toISOString().split("T")[0] : new Date().toISOString().split("T")[0],
    encrypted: true,
  }));

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const arrayBuffer = await file.arrayBuffer();
      const base64Data = btoa(
        new Uint8Array(arrayBuffer).reduce((data, byte) => data + String.fromCharCode(byte), "")
      );
      
      const res = await apiRequest("POST", "/api/files/upload", {
        fileName: file.name,
        mimeType: file.type || "application/octet-stream",
        fileData: base64Data,
      });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (fileId: string) => {
      await apiRequest("DELETE", `/api/files/${fileId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
    },
  });

  const addLog = (action: string, details?: string, type: LogEntry["type"] = "info") => {
    const entry: LogEntry = {
      id: Math.random().toString(36).substr(2, 9),
      timestamp: new Date().toLocaleTimeString("en-US", { hour12: false }),
      action,
      details,
      type,
    };
    setLogs((prev) => [...prev, entry]);
  };

  const handleDownload = async (file: FileItem) => {
    addLog("FILE_DOWNLOAD_STARTED", `Decrypting ${file.name}...`);
    try {
      const res = await fetch(`/api/files/${file.id}/download`, { credentials: "include" });
      if (!res.ok) throw new Error("Download failed");
      
      const data = await res.json();
      const binaryString = atob(data.data);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      
      const blob = new Blob([bytes], { type: data.mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = data.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      
      addLog("FILE_DOWNLOADED", `${file.name} decrypted and downloaded`, "success");
    } catch (error) {
      addLog("FILE_DOWNLOAD_FAILED", `Failed to download ${file.name}`, "error");
    }
  };

  const handleDelete = async (file: FileItem) => {
    addLog("FILE_DELETE_STARTED", `Removing ${file.name}...`);
    try {
      await deleteMutation.mutateAsync(file.id);
      addLog("FILE_DELETED", `${file.name} permanently removed`, "success");
    } catch (error) {
      addLog("FILE_DELETE_FAILED", `Failed to delete ${file.name}`, "error");
    }
  };

  const handleView = (file: FileItem) => {
    addLog("FILE_ACCESS", `Viewing ${file.name}`);
  };

  const handleNavigate = (path: string) => {
    setCurrentPath(path);
    addLog("DIRECTORY_CHANGED", `Navigated to ${path}`);
  };

  const handleUpload = async (uploadedFiles: File[]) => {
    for (const file of uploadedFiles) {
      addLog("FILE_UPLOAD_STARTED", `Encrypting ${file.name}...`);
      try {
        await uploadMutation.mutateAsync(file);
        addLog("FILE_UPLOADED", `${file.name} encrypted and stored`, "success");
      } catch (error) {
        addLog("FILE_UPLOAD_FAILED", `Failed to upload ${file.name}`, "error");
      }
    }
  };

  const handleLogout = () => {
    addLog("SESSION_TERMINATED", "User initiated logout", "warning");
    setTimeout(() => {
      onLogout?.();
    }, 500);
  };

  return (
    <div className="flex flex-col h-screen bg-background scanlines">
      <Header
        currentPath={currentPath}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        onUpload={() => setUploadDialogOpen(true)}
      />

      <div className="flex-1 overflow-hidden flex flex-col">
        <Tabs
          value={activeTab}
          onValueChange={setActiveTab}
          className="flex-1 flex flex-col"
        >
          <div className="px-4 pt-4 border-b border-border">
            <TabsList className="bg-card">
              <TabsTrigger data-testid="tab-files" value="files" className="gap-2">
                <FolderOpen className="w-4 h-4" />
                FILES
              </TabsTrigger>
              <TabsTrigger data-testid="tab-upload" value="upload" className="gap-2">
                <Upload className="w-4 h-4" />
                UPLOAD
              </TabsTrigger>
              <TabsTrigger data-testid="tab-logs" value="logs" className="gap-2 md:hidden">
                <Terminal className="w-4 h-4" />
                LOGS
              </TabsTrigger>
            </TabsList>
          </div>

          <div className="flex-1 overflow-hidden flex">
            <div className="flex-1 overflow-auto p-4">
              <TabsContent value="files" className="mt-0 h-full">
                {isLoading ? (
                  <div className="text-center text-muted-foreground py-8">
                    Loading encrypted files...
                  </div>
                ) : (
                  <FileList
                    files={files}
                    currentPath={currentPath}
                    onDownload={handleDownload}
                    onDelete={handleDelete}
                    onView={handleView}
                    onNavigate={handleNavigate}
                  />
                )}
              </TabsContent>

              <TabsContent value="upload" className="mt-0">
                <UploadZone onUpload={handleUpload} />
              </TabsContent>

              <TabsContent value="logs" className="mt-0 md:hidden">
                <AuditLog logs={logs} maxHeight={500} collapsible={false} />
              </TabsContent>
            </div>

            <div className="hidden md:block w-80 border-l border-border p-4 overflow-auto">
              <AuditLog logs={logs} maxHeight={600} />
            </div>
          </div>
        </Tabs>
      </div>

      <StatusBar
        username={username}
        trezorConnected={true}
        encryptionActive={true}
        storageUsed={files.reduce((acc, f) => acc + f.size, 0)}
        storageTotal={10 * 1024 * 1024 * 1024}
        sessionTimeout={1800}
      />

      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="ascii-box max-w-2xl">
          <DialogHeader>
            <DialogTitle className="terminal-glow">UPLOAD FILES</DialogTitle>
          </DialogHeader>
          <UploadZone onUpload={(files) => {
            handleUpload(files);
            setTimeout(() => setUploadDialogOpen(false), 500);
          }} />
        </DialogContent>
      </Dialog>
    </div>
  );
}
