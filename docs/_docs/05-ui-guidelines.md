---
title: UI Guidelines
excerpt: How screens are built, so new ones look and behave like the rest
permalink: /docs/ui-guidelines/
---

The UI is a utilitarian clinical tool modelled on EHR software: staff use it
on phones, tablets and laptops in a field clinic, often in a hurry. Every
choice below favours reading speed, density and big enough touch targets
over decoration.

## 1. Look

- **Theme** (`src/styles/globals.css`): navy app chrome (`bg-chrome`), a
  grey-blue page (`bg-background`), white panels (`bg-card`) with light-blue
  header bands (`bg-band`, `text-chrome`), and square corners everywhere
  (`--radius: 0`). Colour carries meaning only: `primary` for actions and
  links, `destructive` for danger and drug allergies, `warning` for "needs
  attention", `success` for done.
- **Type**: Atkinson Hyperlegible Next for text and Atkinson Hyperlegible
  Mono (`font-mono`) for patient IDs and codes. Both keep 1/l/I, 0/O and 5/S
  apart. `text-xs` and `text-sm` are a notch larger than Tailwind's defaults.
- **Phones and touch** (`touch:` variant, `max-width: 639px` or a coarse
  pointer): controls are at least 44px tall and inputs use 16px text so iOS
  does not zoom. Desktop stays dense (32px controls).
- Use the theme tokens (`text-muted-foreground`, `border-border`,
  `bg-accent`…), not raw palette colours (`slate-500`, `emerald-600`).

## 2. Building blocks

| Component | Use |
| --- | --- |
| `components/ui/*` | shadcn primitives (Button, Badge, Dialog, Sheet, Popover, Command, DropdownMenu…). Use these before writing your own. |
| `interactive/Combobox` | Every "pick one" control (there is no Select). A button showing the choice and a popover list; lists over 7 options get a search box that matches labels and `keywords`, never ids. In forms use `field.SelectField`, which renders it; give long lists a `searchPlaceholder` ("Search medicines…"). |
| `ui/sonner` (`toast` from `sonner`) | Every toast: `toast.success`/`error`/`warning`/`info`, shown bottom right with rich colours and a close button. Inside a modal pass `{ toasterId: "modal" }` (the modal renders `ModalToast`) so the message is not hidden behind the dialog. |
| `PageHeader` | Breadcrumbs, a compact title and the page's primary actions. A `description` only when it says something the title does not. |
| `app/AppPanel` | A bordered section with a band header (title, one-line description, actions). `flush` for tables; `collapsible` + `collapseKey` for reference content (history, photos, notes), remembered per device. |
| `data-table/DataTable` | Every list. TanStack Table on the shadcn Table: band header, striped dense rows, client-side sorting, and phone cards from the same rows (`mobileTitle`/`mobileFields`/`mobileActions`, or `mobileCard`). `meta: { className: "max-lg:hidden" }` hides a column below a width. |
| `patient/PatientBanner` | The top of every patient screen: photo, name, ID, age and sex, DOB, cards, and the drug allergy band. |
| `patient/AllergyFlag` | Drug allergies: a red tag in lists (`compact`), a full-width red band in the banner (`full`). |
| `patient/PatientRosterList`, `patient/StationWorklist` | Patient lists: the Patients page and the station worklists. |

## 3. Rules

- **Rows are links.** When a row opens something, pass `getRowHref` to
  `DataTable`: the first cell becomes a link stretched over the row and a
  chevron marks it. Do not add "View", "Open" or "Details" buttons. Buttons
  that *do* something (dispense, edit in place) can stay in a row; they sit
  above the row link.
- **No filler text.** No page descriptions like "Manage X here", no
  placeholder subtitles, no labels that repeat the heading.
- **Show the work first.** The form or worklist goes at the top; history,
  photos and optional notes go in collapsed `AppPanel`s with a one-line
  summary.
- **Dense, aligned data.** Numbers are tabular. Dates in lists use
  `formatShortVisitDate` ("Today 14:30"). Missing values show "–", not
  "-" or "N/A".
- **Drug allergies are never hidden** behind a click, a hover or a
  collapsed section.
- **Phones get the same features.** Tables become cards, actions go full
  width, nothing needs sideways scrolling unless it is a wide data grid.
- **Search** is one dialog for patients, sections and actions, opened from
  the app bar, `/` or Ctrl/⌘+K (`layouts/UniversalSearch`, loaded with
  `next/dynamic` on first use). Patients match on name, any form of the ID,
  ID number, phone and village; sections on their name and clinical keywords
  (`utils/navigation.ts`). An empty box lists recently opened patients.
  Enter opens the patient where the current route points
  (`usePatientSearchLink`: a station's form, the latest referral, or the
  record); Shift+Enter opens the record.
