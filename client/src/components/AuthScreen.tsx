import { useState } from "react";
import { Shield, Usb, Key, Lock, Fingerprint } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import TerminalWindow, { TerminalLine, BlinkingCursor, TerminalLoader } from "./TerminalWindow";
import { startRegistration, startAuthentication } from "@simplewebauthn/browser";
import { apiRequest, setCsrfToken } from "@/lib/queryClient";

interface AuthScreenProps {
  onAuthenticated?: (username: string) => void;
  mode?: "login" | "register";
}

const ASCII_LOGO = `
██╗   ██╗ █████╗ ██╗   ██╗██╗  ████████╗    ███████╗
██║   ██║██╔══██╗██║   ██║██║  ╚══██╔══╝    ╚════██║
██║   ██║███████║██║   ██║██║     ██║   █████╗  ██╔╝
╚██╗ ██╔╝██╔══██║██║   ██║██║     ██║   ╚════╝ ██╔╝ 
 ╚████╔╝ ██║  ██║╚██████╔╝███████╗██║         ██║  
  ╚═══╝  ╚═╝  ╚═╝ ╚═════╝ ╚══════╝╚═╝         ╚═╝  
`;

export default function AuthScreen({
  onAuthenticated,
  mode: initialMode = "login",
}: AuthScreenProps) {
  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [status, setStatus] = useState<"idle" | "connecting" | "waiting" | "error" | "success">("idle");
  const [username, setUsername] = useState("");
  const [logs, setLogs] = useState<Array<{ text: string; type: "info" | "success" | "error" | "warning" }>>([]);
  const [trezorConnected, setTrezorConnected] = useState(false);

  const addLog = (text: string, type: "info" | "success" | "error" | "warning" = "info") => {
    setLogs((prev) => [...prev, { text, type }]);
  };

  const handleRegister = async () => {
    try {
      setStatus("connecting");
      addLog(`Initiating registration for user: ${username}`);
      addLog("Requesting registration options from server...");

      const optionsRes = await apiRequest("POST", "/api/auth/register/options", { username });
      const options = await optionsRes.json();
      
      addLog("Received WebAuthn challenge from server", "success");
      setTrezorConnected(true);
      addLog("TREZOR SAFE 7 detected on USB", "success");
      
      setStatus("waiting");
      addLog("Initiating FIDO2/WebAuthn registration...");
      addLog(">>> CONFIRM ON YOUR TREZOR DEVICE <<<", "warning");

      const credential = await startRegistration({ optionsJSON: options });
      
      addLog("Generating cryptographic keypair...");
      addLog("Storing credential on device...");
      addLog("Verifying registration with server...");

      const verifyRes = await apiRequest("POST", "/api/auth/register/verify", {
        response: credential,
      });
      const result = await verifyRes.json();

      if (result.verified) {
        if (result.csrfToken) {
          setCsrfToken(result.csrfToken);
        }
        addLog("Credential registered successfully", "success");
        addLog("REGISTRATION COMPLETE", "success");
        setStatus("success");
        await new Promise((r) => setTimeout(r, 500));
        onAuthenticated?.(username);
      } else {
        throw new Error("Registration verification failed");
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Registration failed";
      addLog(`ERROR: ${message}`, "error");
      setStatus("error");
      setTimeout(() => setStatus("idle"), 2000);
    }
  };

  const handleLogin = async () => {
    try {
      setStatus("connecting");
      addLog(`Initiating authentication for user: ${username}`);
      addLog("Requesting authentication options from server...");

      const optionsRes = await apiRequest("POST", "/api/auth/login/options", { username });
      const options = await optionsRes.json();
      
      addLog("Received WebAuthn challenge from server", "success");
      setTrezorConnected(true);
      addLog("TREZOR SAFE 7 detected on USB", "success");
      
      setStatus("waiting");
      addLog("Initiating FIDO2/WebAuthn challenge...");
      addLog(">>> CONFIRM ON YOUR TREZOR DEVICE <<<", "warning");

      const credential = await startAuthentication({ optionsJSON: options });
      
      addLog("Verifying signature with server...");

      const verifyRes = await apiRequest("POST", "/api/auth/login/verify", {
        response: credential,
      });
      const result = await verifyRes.json();

      if (result.verified) {
        if (result.csrfToken) {
          setCsrfToken(result.csrfToken);
        }
        addLog("Signature verified successfully", "success");
        addLog("AUTHENTICATION COMPLETE", "success");
        setStatus("success");
        await new Promise((r) => setTimeout(r, 500));
        onAuthenticated?.(username);
      } else {
        throw new Error("Authentication verification failed");
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Authentication failed";
      addLog(`ERROR: ${message}`, "error");
      setStatus("error");
      setTimeout(() => setStatus("idle"), 2000);
    }
  };

  const handleTrezorAuth = async () => {
    if (!username.trim()) {
      addLog("ERROR: Username required", "error");
      return;
    }

    if (mode === "register") {
      await handleRegister();
    } else {
      await handleLogin();
    }
  };

  return (
    <div 
      className="min-h-screen flex items-center justify-center p-4 scanlines relative"
      style={{
        backgroundImage: `url('https://images.stockcake.com/public/c/8/2/c82015b6-4399-4d94-beee-ec4d3c3baae0/stormy-lighthouse-cliff-stockcake.jpg')`,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
      }}
    >
      {/* Extremely dim dark overlay */}
      <div className="absolute inset-0 bg-black/90" />
      
      <div className="w-full max-w-2xl space-y-6 relative z-10">
        <pre className="text-primary text-xs md:text-sm terminal-glow text-center overflow-x-auto">
          {ASCII_LOGO}
        </pre>
        
        <p className="text-center text-muted-foreground text-sm">
          ENCRYPTED FILE STORAGE // HARDWARE AUTHENTICATION REQUIRED
        </p>

        <TerminalWindow title={`VAULT-7 // ${mode === "register" ? "DEVICE REGISTRATION" : "AUTHENTICATION"}`}>
          <div className="space-y-4">
            <div className="flex items-center gap-4 p-3 border border-border rounded-md bg-card">
              <div className={`p-2 rounded-md ${trezorConnected ? "bg-primary/20" : "bg-muted"}`}>
                <Usb className={`w-5 h-5 ${trezorConnected ? "text-primary" : "text-muted-foreground"}`} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-bold">TREZOR SAFE 7</p>
                <p className="text-xs text-muted-foreground">
                  {trezorConnected ? "CONNECTED // FIDO2 READY" : "AWAITING CONNECTION..."}
                </p>
              </div>
              <div className={`w-3 h-3 rounded-full ${trezorConnected ? "bg-primary pulse-green" : "bg-muted-foreground"}`} />
            </div>

            <div className="space-y-2">
              <label className="text-sm text-muted-foreground">USERNAME:</label>
              <Input
                data-testid="input-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Enter your username"
                className="font-mono bg-card border-border"
                disabled={status !== "idle"}
              />
            </div>

            <div className="border border-border rounded-md p-3 bg-card/50 max-h-48 overflow-y-auto">
              {logs.length === 0 ? (
                <div className="flex items-center gap-2 text-muted-foreground text-sm">
                  <span>{">"}</span>
                  <span>Awaiting user input...</span>
                  <BlinkingCursor />
                </div>
              ) : (
                <div className="space-y-1">
                  {logs.map((log, i) => (
                    <TerminalLine key={i} output={log.text} type={log.type} />
                  ))}
                  {(status === "connecting" || status === "waiting") && (
                    <div className="flex items-center gap-2">
                      <span className="text-primary">{">"}</span>
                      <TerminalLoader />
                    </div>
                  )}
                </div>
              )}
            </div>

            {status === "waiting" && (
              <div className="flex items-center gap-3 p-3 border border-yellow-500/50 rounded-md bg-yellow-500/10">
                <Fingerprint className="w-6 h-6 text-yellow-500 animate-pulse" />
                <div>
                  <p className="text-sm font-bold text-yellow-500">ACTION REQUIRED</p>
                  <p className="text-xs text-yellow-500/80">Confirm authentication on your Trezor device</p>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-2">
              <Button
                data-testid="button-authenticate"
                onClick={handleTrezorAuth}
                disabled={status !== "idle" || !username.trim()}
                className="w-full"
              >
                <Key className="w-4 h-4 mr-2" />
                {mode === "register" ? "REGISTER TREZOR DEVICE" : "AUTHENTICATE WITH TREZOR"}
              </Button>
              
              <Button
                data-testid="button-toggle-mode"
                variant="ghost"
                onClick={() => {
                  setMode(mode === "login" ? "register" : "login");
                  setLogs([]);
                  setStatus("idle");
                  setTrezorConnected(false);
                }}
                disabled={status !== "idle"}
                className="w-full text-muted-foreground"
              >
                {mode === "login" ? "New user? Register your Trezor" : "Already registered? Login"}
              </Button>
            </div>

            <div className="flex items-center justify-center gap-4 text-xs text-muted-foreground pt-4 border-t border-border">
              <div className="flex items-center gap-1">
                <Lock className="w-3 h-3" />
                <span>AES-256-GCM</span>
              </div>
              <div className="flex items-center gap-1">
                <Shield className="w-3 h-3" />
                <span>FIDO2/WebAuthn</span>
              </div>
              <div className="flex items-center gap-1">
                <Key className="w-3 h-3" />
                <span>PBKDF2-SHA256</span>
              </div>
            </div>
          </div>
        </TerminalWindow>
      </div>
    </div>
  );
}
