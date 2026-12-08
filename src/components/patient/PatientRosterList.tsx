import { ReactNode } from "react";
import { PatientCard, PatientCardList } from "@/components/PatientCard";
import { PatientCode } from "@/components/PatientCode";
import { PatientPhoto } from "@/components/PatientPhoto";
import QueryStateView from "@/components/interactive/QueryStateView";
import TableCell from "@/components/TableCell";
import TableHeader from "@/components/TableHeader";
import TableRow from "@/components/TableRow";
import { formatPatientNameWithId } from "@/lib/utils/patient";
import { trpc } from "@/utils/trpc";
import type {
  PatientsRouterListWithLatestVisitItem,
  PatientsRouterListWithLatestVisitOutput,
} from "@/utils/trpc-types";

type Patient = PatientsRouterListWithLatestVisitItem;

export interface PatientRosterColumn {
  header: string;
  renderCell: (patient: Patient) => ReactNode;
}

export interface PatientRosterListProps {
  emptyMessage: string;
  action: (patient: Patient) => ReactNode;
  transform?: (
    patients: PatientsRouterListWithLatestVisitOutput,
  ) => PatientsRouterListWithLatestVisitOutput;
  renderCardExtras?: (patient: Patient) => ReactNode;
  extraColumns?: PatientRosterColumn[];
  identityColumn?: PatientRosterColumn;
}

/**
 * Renders the patient roster as mobile cards and a desktop table. Owns the
 * shared `listWithLatestVisit` query, its loading/error/empty states, and the
 * table/card scaffolding so roster pages only supply their own copy and actions.
 *
 * @param emptyMessage - Copy shown when there are no patients.
 * @param action - Per-patient action rendered in the card and the table's Actions column.
 * @param transform - Optional transform applied to the fetched roster, e.g. sorting.
 * @param renderCardExtras - Optional extra content shown on each mobile card.
 * @param extraColumns - Optional extra desktop columns inserted before Actions.
 * @param identityColumn - Replaces the default ID and Photo columns with one combined column.
 */
export default function PatientRosterList({
  emptyMessage,
  action,
  transform,
  renderCardExtras,
  extraColumns = [],
  identityColumn,
}: PatientRosterListProps) {
  const { data, isLoading, isError, refetch } =
    trpc.patientsRouter.listWithLatestVisit.useQuery();

  const patients = data && transform ? transform(data) : data;
  const headers = [
    ...(identityColumn ? [identityColumn.header] : ["ID", "Photo"]),
    "Name",
    ...extraColumns.map((column) => column.header),
    "Actions",
  ];

  return (
    <QueryStateView
      isLoading={isLoading}
      isError={isError}
      isEmpty={!patients || patients.length === 0}
      emptyMessage={emptyMessage}
      onRetry={refetch}
    >
      {/* Mobile screens: stacked cards */}
      <PatientCardList>
        {patients?.map((patient) => (
          <PatientCard
            key={patient.id}
            pictureUrl={patient.patientImageUrl}
            patientCode={
              <PatientCode
                villageCode={patient.villageCode}
                villageColorHex={patient.villageColorHex}
                id={patient.id}
              />
            }
            name={formatPatientNameWithId(patient.id, patient.name)}
          >
            {renderCardExtras?.(patient)}
            {action(patient)}
          </PatientCard>
        ))}
      </PatientCardList>

      {/* Tablet and desktop screens: full table */}
      <div className="hidden overflow-x-auto md:block">
        <table className="min-w-full divide-y divide-slate-200">
          <TableHeader headers={headers} />
          <tbody className="divide-y divide-slate-200 bg-white">
            {patients?.map((patient) => (
              <TableRow key={patient.id}>
                {identityColumn ? (
                  <TableCell>{identityColumn.renderCell(patient)}</TableCell>
                ) : (
                  <>
                    <TableCell>
                      <PatientCode
                        villageCode={patient.villageCode}
                        villageColorHex={patient.villageColorHex}
                        id={patient.id}
                        className="text-sm font-medium text-slate-900"
                      />
                    </TableCell>
                    <TableCell>
                      <PatientPhoto pictureUrl={patient.patientImageUrl} />
                    </TableCell>
                  </>
                )}
                <TableCell>
                  <span className="text-sm font-medium text-slate-900">
                    {formatPatientNameWithId(patient.id, patient.name)}
                  </span>
                </TableCell>
                {extraColumns.map((column) => (
                  <TableCell key={column.header}>
                    {column.renderCell(patient)}
                  </TableCell>
                ))}
                <TableCell>{action(patient)}</TableCell>
              </TableRow>
            ))}
          </tbody>
        </table>
      </div>
    </QueryStateView>
  );
}
