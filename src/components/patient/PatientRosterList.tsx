import { useMemo, type ReactNode } from "react";
import { createColumnHelper } from "@tanstack/react-table";
import { PatientCard } from "@/components/PatientCard";
import { PatientCode } from "@/components/PatientCode";
import { PatientIdentity } from "@/components/PatientIdentity";
import DataTable from "@/components/data-table/DataTable";
import QueryStateView from "@/components/interactive/QueryStateView";
import { trpc } from "@/utils/trpc";
import type {
  PatientsRouterListWithLatestVisitItem,
  PatientsRouterListWithLatestVisitOutput,
} from "@/utils/trpc-types";

type Patient = PatientsRouterListWithLatestVisitItem;

const columnHelper = createColumnHelper<Patient>();

export interface PatientRosterColumn {
  header: string;
  renderCell: (patient: Patient) => ReactNode;
}

export interface PatientRosterListProps {
  emptyMessage: string;
  /** Rendered in each card and in the table's Actions column. */
  action: (patient: Patient) => ReactNode;
  transform?: (
    patients: PatientsRouterListWithLatestVisitOutput,
  ) => PatientsRouterListWithLatestVisitOutput;
  renderCardExtras?: (patient: Patient) => ReactNode;
  /** Inserted before the Actions column. */
  extraColumns?: PatientRosterColumn[];
}

/** The patient roster as phone cards and a desktop table, with its query states. */
export default function PatientRosterList({
  emptyMessage,
  action,
  transform,
  renderCardExtras,
  extraColumns = [],
}: PatientRosterListProps) {
  const { data, isLoading, isError, refetch } =
    trpc.patientsRouter.listWithLatestVisit.useQuery();

  const patients = useMemo(
    () => (data && transform ? transform(data) : data) ?? [],
    [data, transform],
  );

  const columns = useMemo(
    () => [
      columnHelper.accessor((patient) => patient.name, {
        id: "patient",
        header: "Patient",
        cell: ({ row }) => <PatientIdentity patient={row.original} />,
      }),
      ...extraColumns.map((column, index) =>
        columnHelper.display({
          id: `extra-${index}`,
          header: column.header,
          enableSorting: false,
          cell: ({ row }) => column.renderCell(row.original),
        }),
      ),
      columnHelper.display({
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => action(row.original),
      }),
    ],
    [action, extraColumns],
  );

  return (
    <QueryStateView
      isLoading={isLoading}
      isError={isError}
      isEmpty={patients.length === 0}
      emptyMessage={emptyMessage}
      onRetry={refetch}
    >
      <DataTable
        columns={columns}
        data={patients}
        getRowId={(patient) => String(patient.id)}
        emptyMessage={emptyMessage}
        mobileCard={(patient) => (
          <PatientCard
            pictureUrl={patient.patientImageUrl}
            patientCode={
              <PatientCode
                villageCode={patient.villageCode}
                villageColorHex={patient.villageColorHex}
                id={patient.id}
              />
            }
            name={patient.name}
          >
            {renderCardExtras?.(patient)}
            {action(patient)}
          </PatientCard>
        )}
      />
    </QueryStateView>
  );
}
