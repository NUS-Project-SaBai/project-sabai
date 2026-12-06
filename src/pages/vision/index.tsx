import { StationWorklist } from "@/components/patient/StationWorklist";
import { paths } from "@/utils/paths";

export default function VisionPage() {
  return (
    <StationWorklist
      station="Vision"
      getRowHref={(patient) => paths.visionUpdateVision(patient.id)}
    />
  );
}
