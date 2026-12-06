import { useMemo } from "react";
import Link from "next/link";
import { ScanFace } from "lucide-react";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import { AppPanel } from "@/components/app/AppPanel";
import QueryStateView from "@/components/interactive/QueryStateView";
import PatientRosterList from "@/components/patient/PatientRosterList";
import { Button } from "@/components/ui/button";
import { useNow } from "@/lib/hooks/useNow";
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
  const query = trpc.patientsRouter.listWithLatestVisit.useQuery();
  const { data } = query;

  // Classified against a ticking clock, so arrivals after the list opened
  // join the queue, and the queue drops visits as they pass 12 h.
  const now = useNow();
  const split = useMemo(() => {
    if (!data) return undefined;
    return {
      recent: data
        .filter((patient) => isRecentVisit(patient.lastVisitDate, now))
        .sort((a, b) => time(a) - time(b)),
      others: data.filter(
        (patient) => !isRecentVisit(patient.lastVisitDate, now),
      ),
    };
  }, [data, now]);

  // The same load seen as each panel's list: failures stay failures (never
  // "0 in the last 12 h"), and a failed refresh keeps the lists on screen.
  const recentQuery = {
    data: split?.recent,
    isError: Boolean(query.isError),
    error: query.error,
  };
  const othersQuery = { ...recentQuery, data: split?.others };

  const rowLinkLabel = `Open ${station.toLowerCase()}:`;
  const onRetry = () => void query.refetch();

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
          split
            ? `${split.recent.length} in the last ${RECENT_VISIT_HOURS} h, earliest first`
            : undefined
        }
        flush
      >
        <QueryStateView
          query={recentQuery}
          onRetry={onRetry}
          loadingMessage="Loading patients…"
          errorMessage="Patients could not be loaded. Check the connection and try again."
          emptyMessage={`No visits started in the last ${RECENT_VISIT_HOURS} hours. Start one from Scan face, or find the patient below.`}
        >
          {(recent) => (
            <PatientRosterList
              patients={recent}
              emptyMessage="No recent visits."
              getRowHref={getRowHref}
              rowLinkLabel={rowLinkLabel}
            />
          )}
        </QueryStateView>
      </AppPanel>
      {split ? (
        <AppPanel
          // With nobody in this session the others are the list to work from,
          // so they are open (a choice made on this device wins). Mounted once
          // the list has loaded and never remounted, so arrivals keep the
          // table's sort.
          defaultOpen={split.recent.length === 0}
          title="Other patients"
          description={`${split.others.length}, latest visit first`}
          collapsible
          collapseKey="station-other-patients"
          flush
        >
          <QueryStateView
            query={othersQuery}
            onRetry={onRetry}
            emptyMessage="No other patients."
          >
            {(others) => (
              <PatientRosterList
                patients={others}
                emptyMessage="No other patients."
                getRowHref={getRowHref}
                rowLinkLabel={rowLinkLabel}
              />
            )}
          </QueryStateView>
        </AppPanel>
      ) : null}
      {/* A separate slot, so the real panel mounts fresh once loaded. */}
      {split ? null : <AppPanel title="Other patients" />}
    </div>
  );
}
