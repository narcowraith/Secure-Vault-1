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
  DialogDescription,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { FolderOpen, Upload, Terminal, X, FileText, Image, Code } from "lucide-react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

interface EncryptedFile {
  id: string;
  userId: string;
  originalName: string;
  encryptedName: string;
  mimeType: string;
  size: number;
  createdAt: string;
}

interface StorageInfo {
  used: number;
  total: number;
  percentage: number;
}

interface UserSettings {
  sessionTimeout: number;
  autoLock: boolean;
  twoFactorEnabled: boolean;
}

interface ViewFileData {
  fileName: string;
  mimeType: string;
  size: number;
  data: string;
  createdAt: string;
}

interface VaultDashboardProps {
  username?: string;
  onLogout?: () => void;
}

export default function VaultDashboard({
  username = "user",
  onLogout,
}: VaultDashboardProps) {
  const [currentPath, setCurrentPath] = useState("/vault");
  const [uploadDialogOpen, setUploadDialogOpen] = useState(false);
  const [settingsDialogOpen, setSettingsDialogOpen] = useState(false);
  const [viewDialogOpen, setViewDialogOpen] = useState(false);
  const [viewingFile, setViewingFile] = useState<ViewFileData | null>(null);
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
  const { toast } = useToast();

  const { data: apiFiles = [], isLoading } = useQuery<EncryptedFile[]>({
    queryKey: ["/api/files"],
  });

  const { data: storageInfo } = useQuery<StorageInfo>({
    queryKey: ["/api/storage"],
  });

  const { data: settings, refetch: refetchSettings } = useQuery<UserSettings>({
    queryKey: ["/api/settings"],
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
      queryClient.invalidateQueries({ queryKey: ["/api/storage"] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (fileId: string) => {
      await apiRequest("DELETE", `/api/files/${fileId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/files"] });
      queryClient.invalidateQueries({ queryKey: ["/api/storage"] });
    },
  });

  const settingsMutation = useMutation({
    mutationFn: async (newSettings: Partial<UserSettings>) => {
      const res = await apiRequest("PATCH", "/api/settings", newSettings);
      return res.json();
    },
    onSuccess: () => {
      refetchSettings();
      toast({
        title: "Settings Updated",
        description: "Your preferences have been saved.",
      });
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

  const handleView = async (file: FileItem) => {
    addLog("FILE_VIEW_STARTED", `Decrypting ${file.name} for viewing...`);
    try {
      const res = await fetch(`/api/files/${file.id}/view`, { credentials: "include" });
      if (!res.ok) throw new Error("View failed");
      
      const data: ViewFileData = await res.json();
      setViewingFile(data);
      setViewDialogOpen(true);
      addLog("FILE_VIEWED", `Viewing ${file.name}`, "success");
    } catch (error) {
      addLog("FILE_VIEW_FAILED", `Failed to view ${file.name}`, "error");
      toast({
        title: "View Failed",
        description: "Could not open file for viewing.",
        variant: "destructive",
      });
    }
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
      } catch (error: any) {
        const message = error?.message || "Upload failed";
        addLog("FILE_UPLOAD_FAILED", `Failed to upload ${file.name}: ${message}`, "error");
      }
    }
  };

  const handleLogout = () => {
    addLog("SESSION_TERMINATED", "User initiated logout", "warning");
    setTimeout(() => {
      onLogout?.();
    }, 500);
  };

  const handleOpenSettings = () => {
    setSettingsDialogOpen(true);
  };

  const getFilePreview = () => {
    if (!viewingFile) return null;
    
    const mimeType = viewingFile.mimeType || "";
    
    if (mimeType.startsWith("image/")) {
      return (
        <div className="flex items-center justify-center p-4 bg-muted rounded-md">
          <img 
            src={`data:${mimeType};base64,${viewingFile.data}`} 
            alt={viewingFile.fileName}
            className="max-w-full max-h-96 object-contain rounded"
          />
        </div>
      );
    }
    
    if (mimeType.startsWith("text/") || 
        mimeType === "application/json" || 
        mimeType === "application/javascript" ||
        mimeType === "application/xml") {
      try {
        const text = atob(viewingFile.data);
        return (
          <pre className="p-4 bg-muted rounded-md overflow-auto max-h-96 text-sm font-mono whitespace-pre-wrap">
            {text.substring(0, 10000)}
            {text.length > 10000 && "\n... (truncated)"}
          </pre>
        );
      } catch {
        return <p className="text-muted-foreground">Unable to decode file content.</p>;
      }
    }
    
    return (
      <div className="p-8 text-center">
        <FileText className="w-16 h-16 mx-auto mb-4 text-muted-foreground" />
        <p className="text-muted-foreground">
          Preview not available for this file type.
        </p>
        <p className="text-sm text-muted-foreground mt-2">
          Download the file to view its contents.
        </p>
      </div>
    );
  };

  const getFileIcon = () => {
    if (!viewingFile) return <FileText className="w-5 h-5" />;
    const mimeType = viewingFile.mimeType || "";
    if (mimeType.startsWith("image/")) return <Image className="w-5 h-5" />;
    if (mimeType.startsWith("text/") || mimeType.includes("json") || mimeType.includes("javascript")) {
      return <Code className="w-5 h-5" />;
    }
    return <FileText className="w-5 h-5" />;
  };

  return (
    <div className="flex flex-col h-screen bg-background scanlines">
      <Header
        currentPath={currentPath}
        onNavigate={handleNavigate}
        onLogout={handleLogout}
        onUpload={() => setUploadDialogOpen(true)}
        onSettings={handleOpenSettings}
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
        storageUsed={storageInfo?.used || 0}
        storageTotal={storageInfo?.total || 500 * 1024 * 1024}
        sessionTimeout={settings?.sessionTimeout || 1800}
      />

      <Dialog open={uploadDialogOpen} onOpenChange={setUploadDialogOpen}>
        <DialogContent className="ascii-box max-w-2xl">
          <DialogHeader>
            <DialogTitle className="terminal-glow">UPLOAD FILES</DialogTitle>
            <DialogDescription>
              Files will be encrypted with AES-256-GCM before storage.
            </DialogDescription>
          </DialogHeader>
          <UploadZone onUpload={(files) => {
            handleUpload(files);
            setTimeout(() => setUploadDialogOpen(false), 500);
          }} />
        </DialogContent>
      </Dialog>

      <Dialog open={settingsDialogOpen} onOpenChange={setSettingsDialogOpen}>
        <DialogContent className="ascii-box max-w-md">
          <DialogHeader>
            <DialogTitle className="terminal-glow">SETTINGS</DialogTitle>
            <DialogDescription>
              Configure your vault security preferences.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-6 py-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="session-timeout" className="text-sm font-medium">Session Timeout</Label>
                <p className="text-xs text-muted-foreground">Auto-logout after inactivity</p>
              </div>
              <Select 
                value={String(settings?.sessionTimeout || 1800)}
                onValueChange={(value) => settingsMutation.mutate({ sessionTimeout: parseInt(value) })}
              >
                <SelectTrigger className="w-32" data-testid="select-session-timeout">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="300">5 min</SelectItem>
                  <SelectItem value="900">15 min</SelectItem>
                  <SelectItem value="1800">30 min</SelectItem>
                  <SelectItem value="3600">1 hour</SelectItem>
                  <SelectItem value="7200">2 hours</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="auto-lock" className="text-sm font-medium">Auto Lock</Label>
                <p className="text-xs text-muted-foreground">Lock vault when idle</p>
              </div>
              <Switch
                id="auto-lock"
                data-testid="switch-auto-lock"
                checked={settings?.autoLock ?? true}
                onCheckedChange={(checked) => settingsMutation.mutate({ autoLock: checked })}
              />
            </div>

            <div className="flex items-center justify-between gap-4">
              <div>
                <Label htmlFor="two-factor" className="text-sm font-medium">Two-Factor Auth</Label>
                <p className="text-xs text-muted-foreground">Enhanced security layer</p>
              </div>
              <Switch
                id="two-factor"
                data-testid="switch-two-factor"
                checked={settings?.twoFactorEnabled ?? false}
                onCheckedChange={(checked) => settingsMutation.mutate({ twoFactorEnabled: checked })}
              />
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
        <DialogContent className="ascii-box max-w-4xl max-h-[90vh] overflow-hidden flex flex-col">
          <DialogHeader className="flex flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              {getFileIcon()}
              <div>
                <DialogTitle className="terminal-glow">{viewingFile?.fileName || "File Viewer"}</DialogTitle>
                <DialogDescription className="text-xs">
                  {viewingFile?.mimeType} - {viewingFile ? Math.round(viewingFile.size / 1024) : 0} KB
                </DialogDescription>
              </div>
            </div>
          </DialogHeader>
          <div className="flex-1 overflow-auto">
            {getFilePreview()}
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
