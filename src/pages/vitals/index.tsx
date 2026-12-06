import { StationWorklist } from "@/components/patient/StationWorklist";
import { paths } from "@/utils/paths";

export default function VitalsPage() {
  return (
    <StationWorklist
      station="Vitals"
      getRowHref={(patient) => paths.vitalsDetail(patient.id)}
    />
  );
}
