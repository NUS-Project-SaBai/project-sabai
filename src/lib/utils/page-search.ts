import MiniSearch from "minisearch";
import { allNavItems, subPages, type NavItem } from "@/utils/navigation";

const searchablePages = [...allNavItems, ...subPages];

// Built once per app load; only the search dialog imports this module, so
// MiniSearch stays out of the app shell's bundle.
const pageIndex = new MiniSearch<NavItem & { id: string }>({
  fields: ["name", "keywords"],
  storeFields: ["id"],
  searchOptions: {
    prefix: true,
    // Typos are forgiven in words of 4+ letters only ("vitls"), never in
    // short keywords like "bp".
    fuzzy: (term) => (/^\p{L}{4,}$/u.test(term) ? 0.2 : false),
    combineWith: "OR",
    boost: { name: 3 },
  },
});
pageIndex.addAll(searchablePages.map((page) => ({ ...page, id: page.href })));

const pagesByHref = new Map(searchablePages.map((page) => [page.href, page]));

/** Pages matching a search (name or clinical keywords), best first. */
export function searchPages(query: string, limit = 5): NavItem[] {
  const text = query.trim();
  if (!text) return [];
  return pageIndex
    .search(text)
    .slice(0, limit)
    .flatMap((result) => {
      const page = pagesByHref.get(String(result.id));
      return page ? [page] : [];
    });
}
