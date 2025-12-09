import FileList, { FileItem } from "../FileList";

// todo: remove mock functionality
const mockFiles: FileItem[] = [
  {
    id: "1",
    name: "financial_records_2024.xlsx",
    encryptedName: "a7f3...d92e.enc",
    size: 2457600,
    type: "file",
    modified: "2024-12-08",
    encrypted: true,
  },
  {
    id: "2",
    name: "contracts",
    encryptedName: "b8c4...e31f.enc",
    size: 0,
    type: "folder",
    modified: "2024-12-07",
    encrypted: true,
  },
  {
    id: "3",
    name: "private_keys.txt",
    encryptedName: "c9d5...f42g.enc",
    size: 4096,
    type: "file",
    modified: "2024-12-06",
    encrypted: true,
  },
  {
    id: "4",
    name: "backup_wallet.json",
    encryptedName: "d0e6...g53h.enc",
    size: 8192,
    type: "file",
    modified: "2024-12-05",
    encrypted: true,
  },
];

export default function FileListExample() {
  return (
    <div className="p-4 bg-background">
      <FileList
        files={mockFiles}
        currentPath="/vault/documents"
        onDownload={(file) => console.log("Download:", file.name)}
        onDelete={(file) => console.log("Delete:", file.name)}
        onView={(file) => console.log("View:", file.name)}
        onNavigate={(path) => console.log("Navigate:", path)}
      />
    </div>
  );
}
