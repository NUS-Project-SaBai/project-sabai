import { useMemo, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { createColumnHelper } from "@tanstack/react-table";
import { trpc } from "@/utils/trpc";
import type { VillageCode } from "@/db/schema/villageCodes";
import Breadcrumbs from "@/components/Breadcrumbs";
import PageTitle from "@/components/PageTitle";
import DataTable from "@/components/data-table/DataTable";
import DeleteModal from "@/components/village-codes/DeleteModal";
import ChangeModal from "@/components/village-codes/ChangeModal";
import LoadingSpinner from "@/components/LoadingSpinner";
import { Button } from "@/components/interactive/Button/Button";
import { paths } from "@/utils/paths";
import type { VillageCodesRouterListItem } from "@/utils/trpc-types";

const columnHelper = createColumnHelper<VillageCodesRouterListItem>();

function StatusPill({ isVisible }: { isVisible: boolean }) {
  return isVisible ? (
    <span className="inline-flex items-center rounded-full bg-green-50 px-2 py-1 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20">
      Active
    </span>
  ) : (
    <span className="inline-flex items-center rounded-full bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-500/10">
      Hidden
    </span>
  );
}

function Content({
  showHidden,
  openEdit,
  openDelete,
}: {
  showHidden: boolean;
  openEdit: (code: VillageCode) => void;
  openDelete: (code: VillageCode) => void;
}) {
  const { data: codes, isLoading } = trpc.villageCodesRouter.list.useQuery(
    {
      includeHidden: showHidden,
    },
    // Keep the current table visible while the "Show hidden" variant loads
    // instead of blanking the whole page.
    { placeholderData: keepPreviousData },
  );

  const columns = useMemo(
    () => [
      columnHelper.accessor("code", {
        header: "Code",
      }),
      columnHelper.accessor("name", {
        header: "Name",
      }),
      columnHelper.accessor("colorHex", {
        header: "Color",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex items-center gap-2">
            <span
              className="h-4 w-4 rounded-full border border-border"
              style={{ backgroundColor: row.original.colorHex }}
            />
            <span className="font-mono text-xs text-muted-foreground">
              {row.original.colorHex}
            </span>
          </div>
        ),
      }),
      columnHelper.accessor((code) => (code.isVisible ? 1 : 0), {
        id: "status",
        header: "Status",
        cell: ({ row }) => <StatusPill isVisible={row.original.isVisible} />,
      }),
      columnHelper.display({
        id: "actions",
        header: "Actions",
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex gap-2">
            <Button
              onClick={() => openEdit(row.original)}
              colour="indigo"
              size="small"
              title="Edit"
            />
            <Button
              onClick={() => openDelete(row.original)}
              colour="red"
              size="small"
              title="Delete"
            />
          </div>
        ),
      }),
    ],
    [openEdit, openDelete],
  );

  if (isLoading) {
    return (
      <LoadingSpinner message="Loading Village Codes..." className="p-12" />
    );
  }

  return (
    <DataTable
      columns={columns}
      data={codes ?? []}
      getRowId={(code) => (code.id != null ? String(code.id) : code.code)}
      emptyMessage="No village codes found."
      mobileListLabel="Village codes"
      mobileTitle={(code) => (
        <span className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden
            className="h-3 w-3 shrink-0 rounded-full border border-border"
            style={{ backgroundColor: code.colorHex }}
          />
          <span className="shrink-0 font-mono font-medium">{code.code}</span>
          <span className="truncate text-muted-foreground">{code.name}</span>
        </span>
      )}
      mobileFields={(code) => [
        { label: "Status", value: <StatusPill isVisible={code.isVisible} /> },
      ]}
      mobileActions={(code) => (
        <>
          <Button
            onClick={() => openEdit(code)}
            colour="indigo"
            size="small"
            title="Edit"
          />
          <Button
            onClick={() => openDelete(code)}
            colour="red"
            size="small"
            title="Delete"
          />
        </>
      )}
    />
  );
}

type ModalState =
  | { kind: "new" }
  | { kind: "edit"; code: VillageCode }
  | { kind: "delete"; code: VillageCode }
  | null;

function VillageCodesPage() {
  const [modal, setModal] = useState<ModalState>(null);
  const [showHidden, setShowHidden] = useState(false);

  const openEdit = (code: VillageCode) => setModal({ kind: "edit", code });

  const openDelete = (code: VillageCode) => setModal({ kind: "delete", code });

  const closeModal = () => setModal(null);

  return (
    <div className="min-h-dvh bg-slate-50 p-4 sm:p-6 lg:p-8">
      <PageTitle title="Village Codes" />
      <div className="max-w-5xl">
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "Settings", href: paths.settings() },
            { label: "Village Codes" },
          ]}
        />
        <div className="flex flex-wrap justify-between items-center gap-4 mb-8">
          <h1 className="text-3xl font-bold text-slate-900">Village Codes</h1>
          <div className="flex flex-col items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-slate-600 whitespace-nowrap">
              <input
                type="checkbox"
                checked={showHidden}
                onChange={(e) => setShowHidden(e.target.checked)}
                className="rounded border-slate-300"
              />
              Show Hidden
            </label>
            <Button
              onClick={() => setModal({ kind: "new" })}
              colour="emerald"
              title="New Village Code"
            />
          </div>
        </div>
        <div className="max-w-5xl">
          {modal?.kind === "new" && (
            <ChangeModal onClose={closeModal} mode="new" />
          )}
          {modal?.kind === "edit" && (
            <ChangeModal onClose={closeModal} mode="edit" code={modal.code} />
          )}
          {modal?.kind === "delete" && (
            <DeleteModal onClose={closeModal} code={modal.code} />
          )}
          <div className="rounded-lg border bg-card">
            <Content
              openEdit={openEdit}
              openDelete={openDelete}
              showHidden={showHidden}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

export default VillageCodesPage;
