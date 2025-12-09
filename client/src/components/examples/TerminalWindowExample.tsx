import TerminalWindow, { TerminalLine, BlinkingCursor, TerminalLoader } from "../TerminalWindow";

export default function TerminalWindowExample() {
  return (
    <TerminalWindow title="VAULT-7 // SYSTEM TERMINAL">
      <div className="space-y-2">
        <TerminalLine
          timestamp="2024-12-09 14:32:01"
          command="init vault --secure"
          type="info"
        />
        <TerminalLine
          output="Initializing secure vault environment..."
          type="info"
        />
        <TerminalLine
          output="AES-256-GCM encryption: ACTIVE"
          type="success"
        />
        <TerminalLine
          output="Hardware authentication: REQUIRED"
          type="success"
        />
        <TerminalLine
          command="status"
          type="info"
        />
        <TerminalLine
          output="System ready. Awaiting authentication..."
          type="info"
        />
        <div className="flex items-center gap-2 mt-4">
          <span className="text-primary">{">"}</span>
          <TerminalLoader text="CONNECTING TO TREZOR" />
        </div>
        <div className="flex items-center gap-2">
          <span className="text-primary">{">"}</span>
          <BlinkingCursor />
        </div>
      </div>
    </TerminalWindow>
  );
}
