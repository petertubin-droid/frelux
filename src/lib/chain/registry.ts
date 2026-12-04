/**
 * The chain: every tool sits on a stage, every stage consumes artifacts the
 * earlier stages produce, and nothing is allowed to sit outside the chain.
 *
 * This module is the single place the build order lives. It reads the stage
 * assignments from src/config/tool-stages.ts (so the menu and the chain cannot
 * disagree) and adds what that file cannot express: which artifacts a stage
 * consumes and produces, and the few tools whose real dependencies reach
 * across stages.
 *
 * The rule, enforced by src/lib/chain/registry.test.ts: a tool, calculator,
 * engine or feature added anywhere must be registered here by stage. A missing
 * registration fails the suite, which is how gaps stay visible instead of
 * being discovered by a user.
 */
import { BUILD_STAGES, type ToolPurpose } from "@/config/tool-stages";
import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";
import {
  ARTIFACT_FLOW,
  ARTIFACTS,
  ARTIFACT_IDS,
  STAGE_ORDER,
  stageIndex,
  type ArtifactId,
  type StageId,
} from "./artifacts";

export interface StageChain {
  produces: ArtifactId[];
  /** Artifacts this stage needs before it can start. */
  requires: ArtifactId[];
}

/**
 * Stage level dependencies. The example that motivated this file: blockwork
 * cannot start before the foundation it sits on, so superstructure requires
 * foundation-concrete, and plaster cannot start before the walls exist.
 */
export const STAGE_CHAIN: Record<StageId, StageChain> = {
  plan: {
    produces: ["drawing-set", "quantity-takeoff", "scope-brief"],
    requires: [],
  },
  site: {
    produces: ["site-clearance", "setting-out", "excavation"],
    requires: ["quantity-takeoff"],
  },
  substructure: {
    produces: ["foundation-concrete", "blockwork-to-dpc", "ground-slab"],
    requires: ["excavation", "setting-out"],
  },
  superstructure: {
    produces: ["frame-concrete", "blockwork-walls", "suspended-slab", "roof-structure"],
    requires: ["foundation-concrete", "blockwork-to-dpc"],
  },
  envelope: {
    produces: ["roof-cover", "openings-fixed", "external-render"],
    requires: ["roof-structure", "blockwork-walls"],
  },
  services: {
    produces: ["electrical-rough-in", "plumbing-rough-in", "drainage"],
    requires: ["blockwork-walls", "roof-cover"],
  },
  finishes: {
    produces: [
      "plaster-finish",
      "screed-floor",
      "ceiling-finish",
      "paint-finish",
      "tile-finish",
      "joinery",
    ],
    requires: [
      "blockwork-walls",
      "ground-slab",
      "electrical-rough-in",
      "plumbing-rough-in",
    ],
  },
  external: {
    produces: ["paving", "fence-works", "landscaping"],
    requires: ["site-clearance", "ground-slab"],
  },
  handover: {
    produces: ["snag-list", "completion-certificate", "warranty"],
    requires: ["paint-finish", "tile-finish"],
  },
  cost: {
    produces: ["priced-boq", "cash-flow", "quote"],
    requires: ["quantity-takeoff"],
  },
};

/**
 * Tools whose dependencies or outputs are narrower or wider than their stage.
 * Keep this list short: an override is a statement that the stage rule is too
 * coarse for that tool, and each one is a place a future reader must check.
 */
export const TOOL_OVERRIDES: Record<
  string,
  { requires?: ArtifactId[]; provides?: ArtifactId[] }
> = {
  // Bills and cash flow are built from the priced quantities, not from nothing.
  "boq": { requires: ["quantity-takeoff"] },
  "cash-flow": { requires: ["priced-boq"] },
  "quote-check": { requires: ["priced-boq"] },
};

export interface ChainTool {
  slug: string;
  title: string;
  to: string;
  stage: StageId;
  purpose: ToolPurpose;
  /** Artifacts this tool contributes to. */
  provides: ArtifactId[];
  /** Artifacts that must exist before this tool is useful. */
  requires: ArtifactId[];
}

function stageOf(slug: string): { stage: StageId; purpose: ToolPurpose } | null {
  for (const stage of BUILD_STAGES) {
    const hit = stage.tools.find((tool) => tool.slug === slug);
    if (hit) return { stage: stage.id as StageId, purpose: hit.purpose };
  }
  return null;
}

function buildChain(): Record<string, ChainTool> {
  const chain: Record<string, ChainTool> = {};
  for (const tool of CONSTRUCTION_TOOLS) {
    const placement = stageOf(tool.slug);
    if (!placement) continue; // reported by gapReport as an unregistered tool
    const stageChain = STAGE_CHAIN[placement.stage];
    const override = TOOL_OVERRIDES[tool.slug] ?? {};
    chain[tool.slug] = {
      slug: tool.slug,
      title: tool.title,
      to: tool.to,
      stage: placement.stage,
      purpose: placement.purpose,
      provides: override.provides ?? stageChain.produces,
      requires: override.requires ?? stageChain.requires,
    };
  }
  return chain;
}

export const CHAIN: Record<string, ChainTool> = buildChain();

export function chainEntry(slug: string): ChainTool | null {
  return CHAIN[slug] ?? null;
}

/** The stage a tool runs in, or null when it is not in the chain. */
export function stageOfTool(slug: string): StageId | null {
  return CHAIN[slug]?.stage ?? null;
}

/** Tools that must come before this one, in build order. */
export function upstreamTools(slug: string): ChainTool[] {
  const entry = CHAIN[slug];
  if (!entry) return [];
  const required = new Set(entry.requires);
  return Object.values(CHAIN)
    .filter(
      (other) =>
        other.slug !== slug &&
        stageIndex(other.stage) < stageIndex(entry.stage) &&
        other.provides.some((artifact) => required.has(artifact)),
    )
    .sort((a, b) => stageIndex(a.stage) - stageIndex(b.stage));
}

/** Tools that consume what this one produces. */
export function downstreamTools(slug: string): ChainTool[] {
  const entry = CHAIN[slug];
  if (!entry) return [];
  return Object.values(CHAIN)
    .filter(
      (other) =>
        other.slug !== slug &&
        stageIndex(other.stage) >= stageIndex(entry.stage) &&
        other.requires.some((artifact) => entry.provides.includes(artifact)),
    )
    .sort((a, b) => stageIndex(a.stage) - stageIndex(b.stage));
}

/** Tools registered on a stage, in the order the stage lists them. */
export function toolsForStage(stage: StageId): ChainTool[] {
  return Object.values(CHAIN).filter((tool) => tool.stage === stage);
}

export interface ChainIssue {
  kind:
    | "unregistered-tool"
    | "unknown-stage"
    | "artifact-without-producer"
    | "artifact-with-two-producers"
    | "forward-dependency"
    | "orphan-artifact"
    | "intra-stage-order";
  detail: string;
}

/**
 * Everything that would leave a gap in the chain. An empty list is the only
 * acceptable state, and the test suite treats it that way.
 */
export function gapReport(): ChainIssue[] {
  const issues: ChainIssue[] = [];

  // 1. Every catalogued tool is registered on a stage.
  for (const tool of CONSTRUCTION_TOOLS) {
    if (!CHAIN[tool.slug]) {
      issues.push({
        kind: "unregistered-tool",
        detail: `${tool.slug} is in the catalogue but on no stage`,
      });
    }
  }

  // 2. Every stage id is a known stage.
  for (const stage of BUILD_STAGES) {
    if (!STAGE_ORDER.includes(stage.id as StageId)) {
      issues.push({
        kind: "unknown-stage",
        detail: `${stage.id} is in BUILD_STAGES but not in STAGE_ORDER`,
      });
    }
  }

  // 3. Every artifact has exactly one producing stage.
  for (const artifact of ARTIFACT_IDS) {
    const producers = STAGE_ORDER.filter((stage) =>
      STAGE_CHAIN[stage].produces.includes(artifact),
    );
    if (producers.length === 0) {
      issues.push({
        kind: "artifact-without-producer",
        detail: `${artifact} is consumed but no stage produces it`,
      });
    }
    if (producers.length > 1) {
      issues.push({
        kind: "artifact-with-two-producers",
        detail: `${artifact} is produced by ${producers.join(", ")}`,
      });
    }
  }

  // 4. No stage may depend on its own output or a later stage's.
  for (const stage of STAGE_ORDER) {
    for (const artifact of STAGE_CHAIN[stage].requires) {
      const owner = ARTIFACTS[artifact]?.stage;
      if (!owner) continue;
      if (stageIndex(owner) >= stageIndex(stage)) {
        issues.push({
          kind: "forward-dependency",
          detail: `${stage} requires ${artifact}, produced at ${owner}`,
        });
      }
    }
  }

  // 5. No artifact may be produced and never used. Consumption is stage
  //    requirements plus the finer artifact flow graph. Terminal artifacts are
  //    the handover and cost outputs, which is the point of those stages.
  // Only the outputs a project ends on may have nothing consuming them.
  const terminal = new Set<ArtifactId>(["quote", "cash-flow", "warranty"]);
  const consumed = new Set<ArtifactId>();
  for (const stage of STAGE_ORDER) {
    for (const artifact of STAGE_CHAIN[stage].requires) consumed.add(artifact);
  }
  // A flow edge A -> B means B is built from A, so A is consumed.
  for (const source of Object.keys(ARTIFACT_FLOW)) {
    consumed.add(source as ArtifactId);
  }
  // 5b. A flow edge may not point at an earlier stage: that is a dependency
  //     the build order cannot satisfy.
  for (const [source, targets] of Object.entries(ARTIFACT_FLOW)) {
    const sourceStage = ARTIFACTS[source as ArtifactId]?.stage;
    for (const target of targets ?? []) {
      const targetStage = ARTIFACTS[target]?.stage;
      if (!sourceStage || !targetStage) continue;
      if (stageIndex(targetStage) < stageIndex(sourceStage)) {
        issues.push({
          kind: "forward-dependency",
          detail: `${source} (${sourceStage}) flows to ${target} (${targetStage})`,
        });
      }
    }
  }
  for (const artifact of ARTIFACT_IDS) {
    if (!consumed.has(artifact) && !terminal.has(artifact)) {
      issues.push({
        kind: "orphan-artifact",
        detail: `${artifact} is produced but no stage consumes it`,
      });
    }
  }

  // 6. Inside a stage, a tool that needs a same-stage artifact must sit after
  //    the tool that produces it.
  for (const stage of BUILD_STAGES) {
    const order = stage.tools.map((tool) => tool.slug);
    for (const tool of stage.tools) {
      const entry = CHAIN[tool.slug];
      if (!entry) continue;
      for (const artifact of entry.requires) {
        const owner = ARTIFACTS[artifact]?.stage;
        if (owner !== stage.id) continue;
        const producer = order.findIndex((slug) =>
          CHAIN[slug]?.provides.includes(artifact),
        );
        const consumer = order.indexOf(tool.slug);
        if (producer > consumer) {
          issues.push({
            kind: "intra-stage-order",
            detail: `${tool.slug} needs ${artifact} before ${order[producer]} produces it`,
          });
        }
      }
    }
  }

  return issues;
}
