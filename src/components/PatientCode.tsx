import { formatPatientCode } from "@/lib/utils/patient";

export function PatientCode({
  villageCode,
  villageColorHex,
  id,
  className = "",
}: {
  villageCode: string | null;
  villageColorHex: string | null;
  id: number;
  className?: string;
}) {
  return (
    <span className={`inline-flex items-center gap-1.5 font-mono ${className}`}>
      {villageColorHex && (
        <span
          className="size-2.5 shrink-0 rounded-full"
          style={{ backgroundColor: villageColorHex }}
          title={villageCode ?? undefined}
        />
      )}
      {formatPatientCode(villageCode, id)}
    </span>
  );
}
