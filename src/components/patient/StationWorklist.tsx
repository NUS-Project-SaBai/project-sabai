import { useMemo, useState } from "react";
import Link from "next/link";
import { ScanFace } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { AppPanel } from "@/components/app/AppPanel";
import QueryStateView from "@/components/interactive/QueryStateView";
import PatientRosterList from "@/components/patient/PatientRosterList";
import { Button } from "@/components/ui/button";
import { isRecentVisit, RECENT_VISIT_HOURS } from "@/lib/utils/visit";
import { trpc } from "@/utils/trpc";
import { paths } from "@/utils/paths";
import type { PatientsRouterListWithLatestVisitItem } from "@/utils/trpc-types";

type Patient = PatientsRouterListWithLatestVisitItem;

function time(patient: Patient) {
  return patient.lastVisitDate ? new Date(patient.lastVisitDate).getTime() : 0;
}

/**
 * A station's worklist: patients who arrived this session on top, earliest
 * first (the queue order), and everyone else collapsed below. Each row opens
 * the station's form for that patient.
 */
export function StationWorklist({
  station,
  getRowHref,
}: {
  /** The station's name, e.g. "Vitals". */
  station: string;
  getRowHref: (patient: Patient) => string;
}) {
  const { data, isLoading, isError, refetch } =
    trpc.patientsRouter.listWithLatestVisit.useQuery();

  // "This session" is measured from when the list opened, read once so
  // rendering stays pure.
  const [now] = useState(() => new Date());
  const { recent, others } = useMemo(() => {
    const all = data ?? [];
    return {
      recent: all
        .filter((patient) => isRecentVisit(patient.lastVisitDate, now))
        .sort((a, b) => time(a) - time(b)),
      others: all.filter(
        (patient) => !isRecentVisit(patient.lastVisitDate, now),
      ),
    };
  }, [data, now]);

  const rowLinkLabel = `Open ${station.toLowerCase()}:`;
  const queryState = {
    isLoading,
    isError,
    onRetry: refetch,
    loadingMessage: "Loading patients…",
  };

  return (
    <div className="flex flex-col gap-3">
      <PageTitle title={station} />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: station },
        ]}
        title={station}
        className="mb-0"
        actions={
          <Button asChild variant="outline">
            <Link href={paths.scanFace()}>
              <ScanFace aria-hidden />
              Register / start visit
            </Link>
          </Button>
        }
      />
      <AppPanel
        title="Arrived this session"
        description={
          isLoading
            ? undefined
            : `${recent.length} in the last ${RECENT_VISIT_HOURS} h, earliest first`
        }
        flush
      >
        <QueryStateView
          {...queryState}
          isEmpty={recent.length === 0}
          emptyMessage={`No visits started in the last ${RECENT_VISIT_HOURS} hours. Start one from Scan face, or find the patient below.`}
        >
          <PatientRosterList
            patients={recent}
            emptyMessage="No recent visits."
            getRowHref={getRowHref}
            rowLinkLabel={rowLinkLabel}
          />
        </QueryStateView>
      </AppPanel>
      <AppPanel
        // With nobody in this session the others are the list to work from,
        // so they start open (a choice the user made on this device wins).
        key={!isLoading && recent.length === 0 ? "open" : "closed"}
        defaultOpen={!isLoading && recent.length === 0}
        title="Other patients"
        description={
          isLoading ? undefined : `${others.length}, latest visit first`
        }
        collapsible
        collapseKey="station-other-patients"
        flush
      >
        <QueryStateView
          {...queryState}
          isEmpty={others.length === 0}
          emptyMessage="No other patients."
        >
          <PatientRosterList
            patients={others}
            emptyMessage="No other patients."
            getRowHref={getRowHref}
            rowLinkLabel={rowLinkLabel}
          />
        </QueryStateView>
      </AppPanel>
    </div>
  );
}
