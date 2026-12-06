import { StationWorklist } from "@/components/patient/StationWorklist";
import { paths } from "@/utils/paths";

export default function ConsultsPage() {
  return (
    <StationWorklist
      station="Consults"
      getRowHref={(patient) => paths.consultsDetail(patient.id)}
    />
  );
}
