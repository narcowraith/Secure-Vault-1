import { useState, useEffect } from "react";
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

// todo: remove mock functionality
const mockFiles: FileItem[] = [
  {
    id: "1",
    name: "financial_records_2024.xlsx",
    encryptedName: "a7f3b2c1d8e9f0a1b2c3d4e5f6a7b8c9...d92e.enc",
    size: 2457600,
    type: "file",
    modified: "2024-12-08",
    encrypted: true,
  },
  {
    id: "2",
    name: "contracts",
    encryptedName: "b8c4a3d2e1f0a9b8c7d6e5f4a3b2c1d0...e31f.dir",
    size: 0,
    type: "folder",
    modified: "2024-12-07",
    encrypted: true,
  },
  {
    id: "3",
    name: "private_keys.txt",
    encryptedName: "c9d5b4e3f2a1b0c9d8e7f6a5b4c3d2e1...f42g.enc",
    size: 4096,
    type: "file",
    modified: "2024-12-06",
    encrypted: true,
  },
  {
    id: "4",
    name: "backup_wallet.json",
    encryptedName: "d0e6c5f4a3b2c1d0e9f8a7b6c5d4e3f2...g53h.enc",
    size: 8192,
    type: "file",
    modified: "2024-12-05",
    encrypted: true,
  },
  {
    id: "5",
    name: "important_docs.pdf",
    encryptedName: "e1f7d6a5b4c3d2e1f0a9b8c7d6e5f4a3...h64i.enc",
    size: 15728640,
    type: "file",
    modified: "2024-12-04",
    encrypted: true,
  },
];

interface VaultDashboardProps {
  username?: string;
  onLogout?: () => void;
}

export default function VaultDashboard({
  username = "operator",
  onLogout,
}: VaultDashboardProps) {
  const [files, setFiles] = useState<FileItem[]>(mockFiles);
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

  const handleDownload = (file: FileItem) => {
    addLog("FILE_DOWNLOAD_STARTED", `Decrypting ${file.name}...`);
    // todo: remove mock functionality
    setTimeout(() => {
      addLog("FILE_DOWNLOADED", `${file.name} decrypted and downloaded`, "success");
    }, 1000);
  };

  const handleDelete = (file: FileItem) => {
    setFiles((prev) => prev.filter((f) => f.id !== file.id));
    addLog("FILE_DELETED", `${file.name} permanently removed`, "success");
  };

  const handleView = (file: FileItem) => {
    addLog("FILE_ACCESS", `Viewing ${file.name}`);
  };

  const handleNavigate = (path: string) => {
    setCurrentPath(path);
    addLog("DIRECTORY_CHANGED", `Navigated to ${path}`);
  };

  const handleUpload = (uploadedFiles: File[]) => {
    uploadedFiles.forEach((file) => {
      addLog("FILE_UPLOAD_STARTED", `Encrypting ${file.name}...`);
      
      // todo: remove mock functionality
      setTimeout(() => {
        const newFile: FileItem = {
          id: Math.random().toString(36).substr(2, 9),
          name: file.name,
          encryptedName: Math.random().toString(36).substr(2, 32) + ".enc",
          size: file.size,
          type: "file",
          modified: new Date().toISOString().split("T")[0],
          encrypted: true,
        };
        setFiles((prev) => [newFile, ...prev]);
        addLog("FILE_UPLOADED", `${file.name} encrypted and stored`, "success");
      }, 2000);
    });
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
                <FileList
                  files={files}
                  currentPath={currentPath}
                  onDownload={handleDownload}
                  onDelete={handleDelete}
                  onView={handleView}
                  onNavigate={handleNavigate}
                />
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
