import { useEffect, useState } from "react";
import { Upload } from "lucide-react";
import { cn } from "cn";
import { ALLOWED_FILE_TYPES } from "@/lib/constants/files";

/** A drop zone that also opens the file picker when clicked. */
export default function FileDropzone({
  onFiles,
  disabled,
}: {
  onFiles: (files: FileList) => void;
  disabled: boolean;
}) {
  const [isDragging, setIsDragging] = useState(false);

  // A file dropped outside the zone would open in the tab and lose anything unsaved on the
  // page (e.g. a consult form), so ignore stray drops while the zone is on screen.
  useEffect(() => {
    const ignore = (e: DragEvent) => e.preventDefault();
    window.addEventListener("dragover", ignore);
    window.addEventListener("drop", ignore);
    return () => {
      window.removeEventListener("dragover", ignore);
      window.removeEventListener("drop", ignore);
    };
  }, []);

  return (
    <label
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setIsDragging(true);
      }}
      onDragLeave={(e) => {
        // Moving over the zone's own text fires dragleave on the zone; only
        // leaving the zone itself ends the drag.
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) return;
        setIsDragging(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (!disabled) onFiles(e.dataTransfer.files);
      }}
      className={cn(
        "relative flex flex-col items-center gap-1 overflow-clip border-2 border-dashed p-4 text-center transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-ring has-[:focus-visible]:outline-solid",
        disabled
          ? "cursor-not-allowed border-border bg-muted opacity-60"
          : isDragging
            ? "cursor-pointer border-primary bg-accent"
            : "cursor-pointer border-input bg-muted hover:bg-accent",
      )}
    >
      <input
        type="file"
        multiple
        accept={ALLOWED_FILE_TYPES.join(",")}
        className="sr-only"
        disabled={disabled}
        onChange={(e) => {
          if (e.target.files) onFiles(e.target.files);
          // Lets the same file be picked again after it's removed.
          e.target.value = "";
        }}
      />
      <Upload aria-hidden="true" className="size-5 text-muted-foreground" />
      <p className="font-medium">
        <span className="touch:hidden">
          Drop files here, or click to choose
        </span>
        <span className="hidden touch:inline">Tap to choose files</span>
      </p>
      <p className="text-xs text-muted-foreground touch:text-sm">
        PDF, JPEG, PNG or DOCX, up to 25 MB each
      </p>
    </label>
  );
}
