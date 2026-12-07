import { Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

function formatSize(bytes: number) {
  const kb = bytes / 1024;
  return kb >= 1024 ? `${(kb / 1024).toFixed(2)} MB` : `${kb.toFixed(2)} KB`;
}

export default function SelectedFileRow({
  file,
  description,
  disabled,
  onDescriptionChange,
  onRemove,
}: {
  file: File;
  description: string;
  disabled: boolean;
  onDescriptionChange: (description: string) => void;
  onRemove: () => void;
}) {
  return (
    <li className="flex flex-col gap-1.5 px-2 py-2 odd:bg-card even:bg-stripe">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="font-medium break-all">{file.name}</p>
          <p className="text-xs text-muted-foreground tabular-nums touch:text-sm">
            {formatSize(file.size)}
          </p>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={disabled}
          onClick={onRemove}
          aria-label={`Remove ${file.name}`}
          className="shrink-0 text-destructive hover:bg-destructive/10 hover:text-destructive"
        >
          <Trash2 aria-hidden="true" />
          Remove
        </Button>
      </div>
      <Input
        type="text"
        aria-label={`Description for ${file.name}`}
        placeholder="Add description…"
        value={description}
        disabled={disabled}
        onChange={(e) => onDescriptionChange(e.target.value)}
        className="bg-card"
      />
    </li>
  );
}
