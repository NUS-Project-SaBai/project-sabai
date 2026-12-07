import { useMemo, useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { createColumnHelper } from "@tanstack/react-table";
import { trpc } from "@/utils/trpc";
import type { VillageCode } from "@/db/schema/villageCodes";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { cn } from "cn";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { AppPanel } from "@/components/app/AppPanel";
import DataTable from "@/components/data-table/DataTable";
import DeleteModal from "@/components/village-codes/DeleteModal";
import ChangeModal from "@/components/village-codes/ChangeModal";
import QueryStateView from "@/components/interactive/QueryStateView";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import { paths } from "@/utils/paths";
import type { VillageCodesRouterListItem } from "@/utils/trpc-types";

const columnHelper = createColumnHelper<VillageCodesRouterListItem>();

/** Hidden codes are kept for old visits but not offered for new ones. */
function StatusPill({ isVisible }: { isVisible: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex h-5 items-center border px-1.5 text-xs font-semibold",
        isVisible
          ? "border-success/40 bg-success-subtle text-success"
          : "border-border bg-muted text-muted-foreground",
      )}
    >
      {isVisible ? "Active" : "Hidden"}
    </span>
  );
}

function Swatch({ colorHex }: { colorHex: string }) {
  return (
    <span
      aria-hidden
      className="size-3.5 shrink-0 border border-border"
      style={{ backgroundColor: colorHex }}
    />
  );
}

function RowActions({
  code,
  openEdit,
  openDelete,
}: {
  code: VillageCode;
  openEdit: (code: VillageCode) => void;
  openDelete: (code: VillageCode) => void;
}) {
  return (
    <>
      <Button variant="outline" onClick={() => openEdit(code)}>
        <Pencil aria-hidden />
        Edit
      </Button>
      <Button variant="destructive" onClick={() => openDelete(code)}>
        <Trash2 aria-hidden />
        Delete
      </Button>
    </>
  );
}

function VillageCodesTable({
  showHidden,
  openEdit,
  openDelete,
}: {
  showHidden: boolean;
  openEdit: (code: VillageCode) => void;
  openDelete: (code: VillageCode) => void;
}) {
  const codesQuery = trpc.villageCodesRouter.list.useQuery(
    { includeHidden: showHidden },
    // Keep the table visible while toggling "Show hidden".
    { placeholderData: keepPreviousData },
  );

  const columns = useMemo(
    () => [
      columnHelper.accessor("code", {
        header: "Code",
        cell: ({ row }) => (
          <span className="flex items-center gap-2">
            <Swatch colorHex={row.original.colorHex} />
            <span className="font-mono font-semibold">{row.original.code}</span>
          </span>
        ),
      }),
      columnHelper.accessor("name", {
        header: "Name",
      }),
      columnHelper.accessor("colorHex", {
        header: "Colour",
        enableSorting: false,
        meta: { className: "max-md:hidden" },
        cell: ({ getValue }) => (
          <span className="font-mono text-xs text-muted-foreground">
            {getValue()}
          </span>
        ),
      }),
      columnHelper.accessor((code) => (code.isVisible ? 1 : 0), {
        id: "status",
        header: "Status",
        cell: ({ row }) => <StatusPill isVisible={row.original.isVisible} />,
      }),
      columnHelper.display({
        id: "actions",
        header: () => <span className="sr-only">Actions</span>,
        enableSorting: false,
        cell: ({ row }) => (
          <div className="flex justify-end gap-1.5">
            <RowActions
              code={row.original}
              openEdit={openEdit}
              openDelete={openDelete}
            />
          </div>
        ),
      }),
    ],
    [openEdit, openDelete],
  );

  return (
    <QueryStateView
      query={codesQuery}
      // The table has its own empty message.
      isEmpty={() => false}
      loadingMessage="Loading Village Codes..."
      errorMessage="Village codes could not be loaded."
      emptyMessage=""
      onRetry={() => void codesQuery.refetch()}
    >
      {(codes) => (
        <DataTable
          columns={columns}
          data={codes}
          getRowId={(code) => (code.id != null ? String(code.id) : code.code)}
          emptyMessage="No village codes found."
          mobileListLabel="Village codes"
          mobileTitle={(code) => (
            <span className="flex min-w-0 items-center gap-2">
              <Swatch colorHex={code.colorHex} />
              <span className="shrink-0 font-mono">{code.code}</span>
              <span className="truncate font-normal text-muted-foreground">
                {code.name}
              </span>
            </span>
          )}
          mobileFields={(code) => [
            {
              label: "Status",
              value: <StatusPill isVisible={code.isVisible} />,
            },
          ]}
          mobileActions={(code) => (
            <RowActions
              code={code}
              openEdit={openEdit}
              openDelete={openDelete}
            />
          )}
        />
      )}
    </QueryStateView>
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
    <div className="flex max-w-5xl flex-col">
      <PageTitle title="Village Codes" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Settings", href: paths.settings() },
          { label: "Village Codes" },
        ]}
        title="Village Codes"
        actions={
          <>
            <div className="flex min-h-8 items-center gap-2 touch:min-h-11">
              <Checkbox
                id="show-hidden"
                checked={showHidden}
                onCheckedChange={(checked) => setShowHidden(checked === true)}
              />
              <Label htmlFor="show-hidden" className="font-semibold">
                Show Hidden
              </Label>
            </div>
            <Button onClick={() => setModal({ kind: "new" })}>
              <Plus aria-hidden />
              New Village Code
            </Button>
          </>
        }
      />
      {modal?.kind === "new" && <ChangeModal onClose={closeModal} mode="new" />}
      {modal?.kind === "edit" && (
        <ChangeModal onClose={closeModal} mode="edit" code={modal.code} />
      )}
      {modal?.kind === "delete" && (
        <DeleteModal onClose={closeModal} code={modal.code} />
      )}
      <AppPanel flush>
        <VillageCodesTable
          openEdit={openEdit}
          openDelete={openDelete}
          showHidden={showHidden}
        />
      </AppPanel>
    </div>
  );
}

export default VillageCodesPage;
