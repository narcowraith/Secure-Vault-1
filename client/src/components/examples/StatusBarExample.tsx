import StatusBar from "../StatusBar";

export default function StatusBarExample() {
  return (
    <div className="bg-background">
      <StatusBar
        username="operator"
        trezorConnected={true}
        encryptionActive={true}
        storageUsed={256 * 1024 * 1024}
        storageTotal={2 * 1024 * 1024 * 1024}
        sessionTimeout={1423}
      />
    </div>
  );
}
