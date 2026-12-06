import { useState } from "react";
import { keepPreviousData } from "@tanstack/react-query";
import { trpc } from "@/utils/trpc";
import type { VillageCode } from "@/db/schema/villageCodes";
import Breadcrumbs from "@/components/Breadcrumbs";
import PageTitle from "@/components/PageTitle";
import TableHeader from "@/components/TableHeader";
import TableRow from "@/components/TableRow";
import TableCell from "@/components/TableCell";
import DeleteModal from "@/components/village-codes/DeleteModal";
import ChangeModal from "@/components/village-codes/ChangeModal";
import LoadingSpinner from "@/components/LoadingSpinner";
import { Button } from "@/components/interactive/Button/Button";
import { paths } from "@/utils/paths";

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

  if (isLoading) {
    return (
      <LoadingSpinner message="Loading Village Codes..." className="p-12" />
    );
  }

  return (
    <table className="min-w-full divide-y divide-slate-200">
      <TableHeader headers={["Code", "Name", "Color", "Status", "actions"]} />
      <tbody className="divide-y divide-slate-200 bg-white">
        {codes?.map((code: VillageCode) => (
          <TableRow key={code.id}>
            <TableCell>{code.code}</TableCell>
            <TableCell>{code.name}</TableCell>
            <TableCell>
              <div className="flex items-center gap-2">
                <span
                  className="h-4 w-4 rounded-full border border-slate-200 shadow-sm"
                  style={{ backgroundColor: code.colorHex }}
                />
                <span className="text-slate-500 font-mono text-xs">
                  {code.colorHex}
                </span>
              </div>
            </TableCell>
            <TableCell>
              {code.isVisible ? (
                <span className="inline-flex items-center rounded-full bg-green-50 px-2 py-1 text-xs font-medium text-green-700 ring-1 ring-inset ring-green-600/20">
                  Active
                </span>
              ) : (
                <span className="inline-flex items-center rounded-full bg-slate-50 px-2 py-1 text-xs font-medium text-slate-600 ring-1 ring-inset ring-slate-500/10">
                  Hidden
                </span>
              )}
            </TableCell>
            <TableCell className="flex gap-2">
              <Button
                onClick={() => openEdit(code)}
                colour="indigo"
                title="Edit"
              />
              <Button
                onClick={() => openDelete(code)}
                colour="red"
                title="Delete"
              />
            </TableCell>
          </TableRow>
        ))}
      </tbody>
    </table>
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
    <div className="min-h-screen bg-slate-50 p-8">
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
          <div className="bg-white rounded-xl shadow border border-slate-200 overflow-hidden">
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
