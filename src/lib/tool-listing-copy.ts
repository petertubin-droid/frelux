/**
 * The search listing copy for a calculator route, from the tool registry.
 *
 * The prerenderer writes toolSeoTitle()/toolSeoDescription() into every tool
 * page's static <head>. After hydration, though, each page called useSeo with
 * its own strings (often the bare registry title), so Google's rendered view of
 * /reinforcement/ was titled "Reinforcement / Steel: FRELUX SMART CALC" while
 * the served HTML said "Rebar Calculator ...". Google indexes the rendered
 * title. useSeo now asks this module for the registry copy on tool routes.
 *
 * Loaded lazily from useSeo so the 100-entry registry stays out of the entry
 * chunk; tool pages already import it, so on those pages it costs nothing.
 */
import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";
import {
  toolSeoDescription,
  toolSeoTitle,
} from "../../scripts/lib/tool-seo.mjs";

const byPath = new Map<string, { title: string; description: string }>();
for (const tool of CONSTRUCTION_TOOLS) {
  const path = String(tool.to || `/${tool.slug}`).replace(/(.)\/+$/, "$1");
  if (byPath.has(path)) continue;
  byPath.set(path, {
    title: toolSeoTitle(tool),
    description: toolSeoDescription(tool),
  });
}

export function toolListingCopyFor(
  pathname: string,
): { title: string; description: string } | null {
  const path = String(pathname || "").replace(/(.)\/+$/, "$1");
  return byPath.get(path) ?? null;
}
