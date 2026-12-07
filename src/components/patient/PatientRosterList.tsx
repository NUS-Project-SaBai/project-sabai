import { useMemo, type ReactNode } from "react";
import { createColumnHelper } from "@tanstack/react-table";
import { PatientCard } from "@/components/PatientCard";
import { PatientCode } from "@/components/PatientCode";
import { PatientPhoto } from "@/components/PatientPhoto";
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

  const patients = useMemo(
    () => (data && transform ? transform(data) : data) ?? [],
    [data, transform],
  );

  const columns = useMemo(() => {
    const identityColumns = identityColumn
      ? [
          columnHelper.accessor((patient) => patient.id, {
            id: "identity",
            header: identityColumn.header,
            cell: ({ row }) => identityColumn.renderCell(row.original),
          }),
        ]
      : [
          columnHelper.accessor((patient) => patient.id, {
            id: "patientCode",
            header: "ID",
            cell: ({ row }) => (
              <PatientCode
                villageCode={row.original.villageCode}
                villageColorHex={row.original.villageColorHex}
                id={row.original.id}
                className="text-sm font-medium text-slate-900 tabular-nums"
              />
            ),
          }),
          columnHelper.display({
            id: "photo",
            header: "Photo",
            enableSorting: false,
            cell: ({ row }) => (
              <PatientPhoto pictureUrl={row.original.patientImageUrl} />
            ),
          }),
        ];

    return [
      ...identityColumns,
      columnHelper.accessor((patient) => patient.name, {
        id: "name",
        header: "Name",
        cell: ({ row }) => (
          <span className="text-sm font-medium text-slate-900">
            {row.original.name}
          </span>
        ),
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
    ];
  }, [action, extraColumns, identityColumn]);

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
