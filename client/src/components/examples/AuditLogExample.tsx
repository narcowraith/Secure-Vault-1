import AuditLog, { LogEntry } from "../AuditLog";

// todo: remove mock functionality
const mockLogs: LogEntry[] = [
  {
    id: "1",
    timestamp: "14:32:01",
    action: "SESSION_START",
    details: "User authenticated via FIDO2/WebAuthn",
    type: "success",
  },
  {
    id: "2",
    timestamp: "14:32:15",
    action: "FILE_UPLOADED",
    details: "financial_records_2024.xlsx (2.3 MB) encrypted",
    type: "info",
  },
  {
    id: "3",
    timestamp: "14:33:42",
    action: "FILE_DOWNLOADED",
    details: "contracts.zip decrypted and downloaded",
    type: "info",
  },
  {
    id: "4",
    timestamp: "14:35:01",
    action: "ENCRYPTION_ERROR",
    details: "Failed to encrypt large_file.bin - retry scheduled",
    type: "error",
  },
  {
    id: "5",
    timestamp: "14:35:30",
    action: "SESSION_TIMEOUT_WARNING",
    details: "Session expires in 5 minutes",
    type: "warning",
  },
  {
    id: "6",
    timestamp: "14:36:00",
    action: "FILE_DELETED",
    details: "old_backup.tar permanently removed",
    type: "success",
  },
];

export default function AuditLogExample() {
  return (
    <div className="p-4 bg-background max-w-2xl mx-auto">
      <AuditLog logs={mockLogs} maxHeight={250} />
    </div>
  );
}
