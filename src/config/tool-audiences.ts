/**
 * The shape the whole tool catalogue is read in: audience first, then build
 * stage, then the order of work inside the stage.
 *
 *   Builders & Contractors / Home Owners / Civil Engineers & QS
 *     └─ 1. Plan, measure and scope … 10. Price, programme and document
 *          └─ tools, measure → price → document → manage → reference
 *
 * The library page, the homepage section and the tools menu all group through
 * this file, so a new tool lands in the right place the moment it declares an
 * `audience` in src/config/construction-tools.ts and a stage in
 * src/config/tool-stages.ts. Nothing here computes a quantity.
 */
import {
  TOOL_AUDIENCES,
  type ToolAudience,
  type ToolAudienceId,
} from "./construction-tools";
import {
  BUILD_STAGES,
  sortByBuildStage,
  stageFor,
  type BuildStage,
} from "./tool-stages";

export interface StageGroup<T> {
  stage: BuildStage;
  tools: T[];
}

export interface AudienceGroup<T> {
  audience: ToolAudience;
  count: number;
  stages: StageGroup<T>[];
}

export function isToolAudienceId(value: unknown): value is ToolAudienceId {
  return TOOL_AUDIENCES.some((audience) => audience.id === value);
}

export function audienceById(
  id: string | null | undefined,
): ToolAudience | undefined {
  return TOOL_AUDIENCES.find((audience) => audience.id === id);
}

/** Split tools into build stages, in build order, dropping empty stages. */
export function groupByStage<T extends { slug: string }>(
  tools: T[],
): StageGroup<T>[] {
  const sorted = sortByBuildStage(tools);
  return BUILD_STAGES.map((stage) => ({
    stage,
    tools: sorted.filter((tool) => stageFor(tool.slug)?.id === stage.id),
  })).filter((group) => group.tools.length > 0);
}

/**
 * Group tools by audience, then by stage. Audiences with no tools in the given
 * list are dropped, so a search or market filter never shows an empty heading.
 */
export function groupByAudienceAndStage<
  T extends { slug: string; audience: ToolAudienceId },
>(tools: T[]): AudienceGroup<T>[] {
  return TOOL_AUDIENCES.map((audience) => {
    const own = tools.filter((tool) => tool.audience === audience.id);
    return { audience, count: own.length, stages: groupByStage(own) };
  }).filter((group) => group.count > 0);
}
