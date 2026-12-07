import { useCallback, useEffect, useId, useMemo, type ReactNode } from "react";
import { useRouter } from "next/router";
import { History, LogOut, Search, type LucideIcon } from "lucide-react";
import { Dialog as DialogPrimitive } from "radix-ui";
import { cn } from "cn";
import { trpc } from "@/utils/trpc";
import { useRecentPatients } from "@/hooks/useRecentPatients";
import { useSignOut } from "@/hooks/useSignOut";
import {
  patientDestinations,
  usePatientSearchLink,
} from "@/hooks/usePatientSearchLink";
import { createPatientSearch } from "@/lib/utils/patient-search";
import { calculateAge, genderInitial } from "@/lib/utils/patient";
import { allNavItems, type NavItem } from "@/utils/navigation";
import { searchPages } from "@/lib/utils/page-search";
import { PatientCode } from "@/components/PatientCode";
import { StaleDataNotice } from "@/components/interactive/QueryStateView";
import { useMachine } from "@/lib/machines/machine";
import { queryView } from "@/lib/machines/queryView";
import {
  activeKey,
  searchMachine,
  settledQuery,
} from "@/lib/machines/universalSearch";
import { PatientPhoto } from "@/components/PatientPhoto";
import { AllergyFlag } from "@/components/patient/AllergyFlag";
import type { PatientsRouterListWithLatestVisitItem } from "@/utils/trpc-types";

type Patient = PatientsRouterListWithLatestVisitItem;

interface Item {
  key: string;
  label: string;
  icon?: LucideIcon;
  patient?: Patient;
  /** `record` opens the patient record instead of the current station. */
  run: (record: boolean) => void;
}

interface Group {
  title: string;
  icon?: LucideIcon;
  items: Item[];
}

const NO_PATIENTS: Patient[] = [];

/** Cap the patient list so typing never blocks on a huge roster. */
export const MAX_PATIENT_RESULTS = 25;

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="border border-border bg-card px-1 font-mono text-[0.6875rem] text-foreground">
      {children}
    </kbd>
  );
}

/**
 * Universal search: one box for patients (name, any form of the ID, ID
 * number, phone, village), sections (with clinical keywords: "bp" → Vitals)
 * and actions. An empty box lists recently opened patients.
 *
 *   ↑/↓ move · Enter open · Shift+Enter patient record · Esc close
 *
 * On a station page Enter opens the patient in that station; each patient
 * also has quick links to the record and every station.
 */
export default function UniversalSearch({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <DialogPrimitive.Content
          aria-describedby="universal-search-help"
          className="fixed inset-x-0 top-0 z-50 flex max-h-dvh flex-col border border-border bg-popover text-popover-foreground shadow-2xl outline-none sm:top-[10dvh] sm:left-1/2 sm:max-h-[78dvh] sm:w-[min(42rem,calc(100vw-2rem))] sm:-translate-x-1/2"
        >
          <DialogPrimitive.Title className="sr-only">
            Search
          </DialogPrimitive.Title>
          <p id="universal-search-help" className="sr-only">
            Search patients, sections and actions. Up and down arrows move,
            Enter opens, Shift+Enter opens the patient record, Escape closes.
          </p>
          {/* Mounted only while open, so every search starts fresh. */}
          {open ? <SearchBody onClose={() => onOpenChange(false)} /> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

function SearchBody({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const listId = useId();
  const optionId = (index: number) => `${listId}-option-${index}`;
  const [search, send] = useMachine(searchMachine);
  const query = search.query;
  const settled = settledQuery(search);
  const signOut = useSignOut();
  const { recentIds, remember } = useRecentPatients();
  const { getPatientLink, target, openLabel } = usePatientSearchLink();

  // Results follow the text once typing pauses (Enter and the arrows don't wait).
  useEffect(() => {
    if (search.kind !== "typing") return;
    const id = window.setTimeout(() => send({ type: "settled" }), 120);
    return () => window.clearTimeout(id);
  }, [search, send]);

  const patientsQuery = trpc.patientsRouter.listWithLatestVisit.useQuery(
    undefined,
    {
      // Edits invalidate this query, so a recent copy is good enough.
      staleTime: 60_000,
    },
  );
  const { refetch } = patientsQuery;
  // A failed refresh keeps the last list (with a notice), never "no matches".
  const patientView = queryView(patientsQuery);
  const patients =
    patientView.status === "ready" ? patientView.data : NO_PATIENTS;
  const searchPatients = useMemo(
    () => createPatientSearch(patients),
    [patients],
  );
  const patientsById = useMemo(
    () => new Map(patients.map((patient) => [patient.id, patient])),
    [patients],
  );

  const buildGroups = useCallback(
    (raw: string): Group[] => {
      const go = (href: string) => {
        onClose();
        void router.push(href);
      };
      const openPatient = (patient: Patient, href: string) => {
        remember(patient.id);
        go(href);
      };
      const patientItem = (patient: Patient): Item => ({
        key: `patient-${patient.id}`,
        label: patient.name,
        patient,
        run: (record) =>
          openPatient(
            patient,
            record ? `/patient/${patient.id}` : getPatientLink(patient.id),
          ),
      });
      const pageItem = (page: NavItem): Item => ({
        key: `page-${page.href}`,
        label: page.name,
        icon: page.icon,
        run: () => go(page.href),
      });
      const actions: Item[] = [
        {
          key: "sign-out",
          label: "Sign out",
          icon: LogOut,
          run: () => {
            onClose();
            signOut();
          },
        },
      ];

      const text = raw.trim();
      if (!text) {
        const recent = recentIds.flatMap((id) => {
          const patient = patientsById.get(id);
          return patient ? [patientItem(patient)] : [];
        });
        return [
          { title: "Recent patients", icon: History, items: recent },
          { title: "Go to", items: allNavItems.map(pageItem) },
        ].filter((group) => group.items.length > 0);
      }

      const lower = text.toLowerCase();
      return [
        { title: "Go to", items: searchPages(text).map(pageItem) },
        {
          title: "Patients",
          items: searchPatients(text)
            .slice(0, MAX_PATIENT_RESULTS)
            .map(patientItem),
        },
        {
          title: "Actions",
          items: actions.filter(
            (action) =>
              action.label.toLowerCase().includes(lower) ||
              (lower.length >= 3 && "log out logout".includes(lower)),
          ),
        },
      ].filter((group) => group.items.length > 0);
    },
    [
      recentIds,
      patientsById,
      searchPatients,
      getPatientLink,
      remember,
      router,
      onClose,
      signOut,
    ],
  );

  const groups = useMemo(() => buildGroups(settled), [buildGroups, settled]);
  const flat = groups.flatMap((group) => group.items);

  // With an empty box the recent patients come first; until they can be
  // shown, nothing is highlighted, so Enter can't open a section instead.
  const recentUnavailable = (text: string) =>
    text.trim() === "" &&
    recentIds.length > 0 &&
    (patientView.status === "pending" || patientView.status === "error");

  const highlightedKey = activeKey(
    search,
    flat.map((item) => item.key),
    !recentUnavailable(settled),
  );
  const highlighted = flat.findIndex((item) => item.key === highlightedKey);

  useEffect(() => {
    if (highlighted < 0) return;
    document
      .getElementById(optionId(highlighted))
      ?.scrollIntoView?.({ block: "nearest" });
    // optionId only depends on listId, which never changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [highlighted]);

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (
      event.key !== "ArrowDown" &&
      event.key !== "ArrowUp" &&
      event.key !== "Enter"
    ) {
      return;
    }
    event.preventDefault();
    // The keys act on the text in the box, even before the list catches up.
    const items =
      search.kind === "typing"
        ? buildGroups(query).flatMap((group) => group.items)
        : flat;
    const keys = items.map((item) => item.key);
    const current = activeKey(search, keys, !recentUnavailable(query));
    if (event.key === "Enter") {
      send({ type: "settled" });
      items.find((item) => item.key === current)?.run(event.shiftKey);
      return;
    }
    send({
      type: "moved",
      delta: event.key === "ArrowDown" ? 1 : -1,
      keys,
      active: current,
    });
  };

  const searching = settled.trim() !== "";
  const summary = searching
    ? flat.length
      ? `${flat.length} result${flat.length === 1 ? "" : "s"}`
      : "No results"
    : "";
  let position = -1;

  return (
    <>
      <div className="flex items-center gap-2 border-b border-band-border bg-band px-3 pt-[env(safe-area-inset-top)]">
        <Search aria-hidden className="size-4 shrink-0 text-muted-foreground" />
        <input
          autoFocus
          type="text"
          role="combobox"
          aria-label="Search patients, sections and actions"
          aria-autocomplete="list"
          aria-expanded="true"
          aria-controls={listId}
          aria-activedescendant={
            highlighted >= 0 ? optionId(highlighted) : undefined
          }
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="go"
          placeholder="Patient name, ID, phone, or a section…"
          className="h-12 min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-muted-foreground touch:text-base"
          value={query}
          onChange={(event) =>
            send({ type: "typed", query: event.target.value })
          }
          onKeyDown={onKeyDown}
        />
        <DialogPrimitive.Close className="flex size-9 shrink-0 items-center justify-center text-sm text-muted-foreground hover:bg-accent touch:size-11">
          <span aria-hidden>Esc</span>
          <span className="sr-only">Close search</span>
        </DialogPrimitive.Close>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {patientView.status === "error" ? (
          <p className="flex items-center justify-center gap-2 px-3 py-4 text-sm text-destructive">
            Patients could not be loaded.
            <button
              type="button"
              className="font-semibold underline"
              onClick={() => void refetch()}
            >
              Try again
            </button>
          </p>
        ) : null}
        {"refreshError" in patientView &&
        patientView.refreshError !== undefined ? (
          <StaleDataNotice onRetry={() => void refetch()} />
        ) : null}
        {searching && flat.length === 0 && patientView.status !== "error" ? (
          <p className="px-3 py-6 text-center text-sm text-muted-foreground">
            {patientView.status === "pending"
              ? "Loading patients…"
              : `Nothing matches “${settled.trim()}”.`}
          </p>
        ) : null}
        {!searching &&
        recentUnavailable(settled) &&
        patientView.status === "pending" ? (
          <p
            role="status"
            className="flex items-center gap-1.5 px-3 pt-2 pb-1 text-xs text-muted-foreground"
          >
            <History aria-hidden className="size-3.5" />
            Loading recent patients…
          </p>
        ) : null}
        <ul
          id={listId}
          role="listbox"
          aria-label="Search results"
          className="py-1"
        >
          {groups.map((group) => (
            <li key={group.title} role="presentation">
              <p
                role="presentation"
                className="flex items-center gap-1.5 px-3 pt-2 pb-1 text-xs font-semibold text-chrome"
              >
                {group.icon ? (
                  <group.icon aria-hidden className="size-3.5" />
                ) : null}
                {group.title}
              </p>
              <ul role="presentation">
                {group.items.map((item) => {
                  position += 1;
                  const index = position;
                  const active = index === highlighted;
                  return (
                    <li
                      key={item.key}
                      id={optionId(index)}
                      role="option"
                      aria-selected={active}
                      data-patient-id={item.patient?.id}
                      onClick={() => item.run(false)}
                      onMouseMove={() => {
                        if (!active)
                          send({ type: "highlighted", key: item.key });
                      }}
                      className={cn(
                        "flex cursor-pointer items-center gap-2.5 px-3 py-1.5 touch:min-h-12 touch:py-2",
                        active
                          ? "bg-accent text-accent-foreground"
                          : "hover:bg-muted",
                      )}
                    >
                      {item.patient ? (
                        <PatientOption
                          patient={item.patient}
                          current={target}
                          onOpen={(href) => {
                            remember(item.patient!.id);
                            onClose();
                            void router.push(href);
                          }}
                        />
                      ) : (
                        <>
                          {item.icon ? (
                            <item.icon
                              aria-hidden
                              className="size-4 shrink-0 text-muted-foreground"
                            />
                          ) : null}
                          <span className="flex-1 text-sm touch:text-base">
                            {item.label}
                          </span>
                        </>
                      )}
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ul>
      </div>

      <footer className="hidden flex-wrap items-center gap-x-3 gap-y-1 border-t border-border bg-stripe px-3 py-1.5 text-xs text-muted-foreground sm:flex [@media(pointer:coarse)]:hidden">
        <span>
          <Kbd>↑</Kbd> <Kbd>↓</Kbd> move
        </span>
        <span>
          <Kbd>Enter</Kbd> open in {openLabel}
        </span>
        <span>
          <Kbd>Shift+Enter</Kbd> patient record
        </span>
        <span>
          <Kbd>Esc</Kbd> close
        </span>
      </footer>
      <span className="sr-only" aria-live="polite">
        {summary}
      </span>
    </>
  );
}

function PatientOption({
  patient,
  current,
  onOpen,
}: {
  patient: Patient;
  current: string;
  onOpen: (href: string) => void;
}) {
  return (
    <div className="flex min-w-0 flex-1 flex-col gap-1 md:flex-row md:items-center md:gap-2.5">
      <div className="flex min-w-0 flex-1 items-center gap-2.5">
        <PatientPhoto pictureUrl={patient.patientImageUrl} size={32} />
        <div className="min-w-0 flex-1">
          <p className="flex min-w-0 items-center gap-2">
            <span className="truncate text-sm font-semibold touch:text-base">
              {patient.name}
            </span>{" "}
            <AllergyFlag
              allergy={patient.drugAllergy}
              className="max-w-[45%] shrink-0"
            />
          </p>
          <p className="flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground touch:text-sm">
            <PatientCode
              villageCode={patient.villageCode}
              villageColorHex={patient.villageColorHex}
              id={patient.id}
            />
            <span>
              {calculateAge(patient.dateOfBirth)} y{" "}
              {genderInitial(patient.gender)}
            </span>
            {patient.identificationNumber ? (
              <span>{patient.identificationNumber}</span>
            ) : null}
            {patient.contactNo ? (
              <span className="tabular-nums">{patient.contactNo}</span>
            ) : null}
          </p>
        </div>
      </div>
      {/* Quick links for mouse and touch; the keyboard uses Enter/Shift+Enter. */}
      <div
        className="flex shrink-0 gap-px pl-[2.625rem] md:pl-0"
        onClick={(event) => event.stopPropagation()}
      >
        {patientDestinations.map((destination) => (
          <button
            key={destination.key}
            type="button"
            tabIndex={-1}
            onClick={() => onOpen(destination.link(patient.id))}
            className={cn(
              "border border-border bg-card px-1.5 py-0.5 text-xs hover:border-primary hover:text-primary touch:px-2.5 touch:py-1.5",
              current === destination.key && "border-primary text-primary",
            )}
          >
            <span className="sr-only">Open {patient.name} in </span>
            {destination.label}
          </button>
        ))}
      </div>
    </div>
  );
}
