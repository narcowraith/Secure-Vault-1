import { Shield, LogOut, Settings, FolderOpen, Upload, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

interface HeaderProps {
  currentPath?: string;
  onNavigate?: (path: string) => void;
  onLogout?: () => void;
  onUpload?: () => void;
  onSettings?: () => void;
}

export default function Header({
  currentPath = "/vault",
  onNavigate,
  onLogout,
  onUpload,
  onSettings,
}: HeaderProps) {
  const pathParts = currentPath.split("/").filter(Boolean);

  return (
    <header className="flex items-center justify-between gap-4 px-4 py-3 bg-card border-b border-border">
      <div className="flex items-center gap-4">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-primary" />
          <span className="font-bold terminal-glow">VAULT-7</span>
        </div>

        <div className="hidden md:flex items-center gap-1 text-sm font-mono">
          <span className="text-primary">root@vault:</span>
          {pathParts.map((part, i) => (
            <span key={i} className="flex items-center">
              <span className="text-muted-foreground">/</span>
              <button
                className="text-foreground hover:text-primary transition-colors"
                onClick={() => onNavigate?.("/" + pathParts.slice(0, i + 1).join("/"))}
              >
                {part}
              </button>
            </span>
          ))}
          <span className="text-primary ml-1">$</span>
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          data-testid="button-upload-header"
          variant="outline"
          onClick={onUpload}
          className="hidden sm:flex"
        >
          <Upload className="w-4 h-4 mr-2" />
          UPLOAD
        </Button>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button data-testid="button-menu" size="icon" variant="ghost">
              <Menu className="w-4 h-4" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="ascii-box">
            <DropdownMenuItem
              data-testid="menu-files"
              onClick={() => onNavigate?.("/vault")}
            >
              <FolderOpen className="w-4 h-4 mr-2" />
              Files
            </DropdownMenuItem>
            <DropdownMenuItem
              data-testid="menu-upload"
              onClick={onUpload}
              className="sm:hidden"
            >
              <Upload className="w-4 h-4 mr-2" />
              Upload
            </DropdownMenuItem>
            <DropdownMenuItem 
              data-testid="menu-settings"
              onClick={onSettings}
            >
              <Settings className="w-4 h-4 mr-2" />
              Settings
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              data-testid="menu-logout"
              onClick={onLogout}
              className="text-destructive"
            >
              <LogOut className="w-4 h-4 mr-2" />
              Logout
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </header>
  );
}
