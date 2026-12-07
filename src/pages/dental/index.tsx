import { StationWorklist } from "@/components/patient/StationWorklist";
import { paths } from "@/utils/paths";

export default function DentalPage() {
  return (
    <StationWorklist
      station="Dental"
      getRowHref={(patient) => paths.dentalDetail(patient.id)}
    />
  );
}
