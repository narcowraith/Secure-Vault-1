import VaultDashboard from "@/pages/VaultDashboard";

export default function VaultDashboardExample() {
  return (
    <VaultDashboard
      username="operator"
      onLogout={() => console.log("Logout triggered")}
    />
  );
}
