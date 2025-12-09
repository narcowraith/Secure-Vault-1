import UploadZone from "../UploadZone";

export default function UploadZoneExample() {
  return (
    <div className="p-4 bg-background max-w-2xl mx-auto">
      <UploadZone
        onUpload={(files) => console.log("Files selected:", files.map(f => f.name))}
      />
    </div>
  );
}
