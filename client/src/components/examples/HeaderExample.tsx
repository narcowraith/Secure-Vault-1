import Header from "../Header";

export default function HeaderExample() {
  return (
    <Header
      currentPath="/vault/documents/private"
      onNavigate={(path) => console.log("Navigate:", path)}
      onLogout={() => console.log("Logout")}
      onUpload={() => console.log("Upload")}
    />
  );
}
