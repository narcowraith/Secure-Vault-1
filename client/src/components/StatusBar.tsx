import { useState, useEffect } from "react";
import { Shield, Usb, Lock, Clock, HardDrive, Wifi } from "lucide-react";

interface StatusBarProps {
  username?: string;
  trezorConnected?: boolean;
  encryptionActive?: boolean;
  storageUsed?: number;
  storageTotal?: number;
  sessionTimeout?: number;
}

export default function StatusBar({
  username = "user",
  trezorConnected = true,
  encryptionActive = true,
  storageUsed = 125 * 1024 * 1024,
  storageTotal = 1024 * 1024 * 1024,
  sessionTimeout = 1800,
}: StatusBarProps) {
  const [timeRemaining, setTimeRemaining] = useState(sessionTimeout);

  useEffect(() => {
    const interval = setInterval(() => {
      setTimeRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const formatStorage = (bytes: number) => {
    const kb = bytes / 1024;
    const mb = kb / 1024;
    const gb = mb / 1024;
    if (gb >= 1) {
      return gb.toFixed(1) + " GB";
    }
    if (mb >= 1) {
      return mb.toFixed(1) + " MB";
    }
    return kb.toFixed(0) + " KB";
  };

  const storagePercent = (storageUsed / storageTotal) * 100;

  return (
    <div className="flex items-center justify-between gap-4 px-4 py-2 bg-card border-t border-border text-xs font-mono flex-wrap">
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-1">
          <Shield className="w-3 h-3 text-primary" />
          <span className="text-muted-foreground">USER:</span>
          <span className="text-foreground">{username}</span>
        </div>

        <div className="flex items-center gap-1">
          <Usb className={`w-3 h-3 ${trezorConnected ? "text-primary" : "text-destructive"}`} />
          <span className="text-muted-foreground">TREZOR:</span>
          <span className={trezorConnected ? "text-primary" : "text-destructive"}>
            {trezorConnected ? "CONNECTED" : "DISCONNECTED"}
          </span>
          {trezorConnected && (
            <div className="w-2 h-2 rounded-full bg-primary pulse-green" />
          )}
        </div>

        <div className="flex items-center gap-1">
          <Lock className={`w-3 h-3 ${encryptionActive ? "text-primary" : "text-muted-foreground"}`} />
          <span className="text-muted-foreground">ENC:</span>
          <span className={encryptionActive ? "text-primary" : "text-muted-foreground"}>
            {encryptionActive ? "AES-256-GCM" : "INACTIVE"}
          </span>
        </div>
      </div>

      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-1">
          <HardDrive className="w-3 h-3 text-muted-foreground" />
          <span className="text-muted-foreground">STORAGE:</span>
          <span className="text-foreground">
            {formatStorage(storageUsed)} / {formatStorage(storageTotal)}
          </span>
          <span className="text-muted-foreground">({storagePercent.toFixed(0)}%)</span>
        </div>

        <div className="flex items-center gap-1">
          <Clock className={`w-3 h-3 ${timeRemaining < 300 ? "text-yellow-500" : "text-muted-foreground"}`} />
          <span className="text-muted-foreground">SESSION:</span>
          <span className={timeRemaining < 300 ? "text-yellow-500" : "text-foreground"}>
            {formatTime(timeRemaining)}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <Wifi className="w-3 h-3 text-primary" />
          <span className="text-primary">SECURE</span>
        </div>
      </div>
    </div>
  );
}
