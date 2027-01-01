/**
 * The embeddable block and cement calculator.
 *
 * Plain DOM, no React: it loads inside an iframe on a publisher's page, often
 * on a phone, so it ships only the masonry engine and this form. Every figure
 * comes from `calculateMasonryTakeoff`, the same function the FRELUX masonry
 * calculator runs, so the widget and the site cannot disagree.
 *
 * Prices are never supplied by the widget. A reader may type their own, and
 * the total says plainly that the prices are theirs.
 */
import {
  MORTAR_PARTS,
  calculateMasonryTakeoff,
  defaultLeafCountFor,
  resolveMarketMasonryConfig,
  type MasonryCalculationResult,
  type MasonryOpening,
} from "@/lib/estimation/masonry-standalone-engine";
import {
  EMBED_HEIGHT_MESSAGE,
  attributionUrl,
  embedCurrency,
  normalizeAccent,
  resolveEmbedMarket,
  textOnAccent,
  type EmbedPrefill,
  type EmbedTheme,
} from "./embed-config";

type Unit = "m" | "ft";
type MixRatio = "1:3" | "1:4" | "1:5" | "1:6";
type Pair = [number, number];

/** Standard openings, stated on the form so nobody has to guess the deduction. */
export const OPENINGS: Record<Unit, { door: Pair; window: Pair }> = {
  m: { door: [0.9, 2.1], window: [1.2, 1.2] },
  ft: { door: [3, 7], window: [4, 4] },
};

const IMPERIAL_MARKETS = new Set(["US"]);
export const MAX_WALLS = 30;
const MIX_RATIOS = Object.keys(MORTAR_PARTS) as MixRatio[];
const LIMITS: Record<Unit, { length: number; height: number; opening: number }> = {
  m: { length: 100000, height: 100, opening: 10 },
  ft: { length: 328000, height: 328, opening: 33 },
};

export interface WallInput {
  length: number;
  height: number;
}

export interface BlockCalculatorInput {
  market: string;
  unit: Unit;
  /** Total length of all walls. Ignored when `walls` is given. */
  length: number;
  /** Height shared by all walls. Ignored when `walls` is given. */
  height: number;
  /** Each wall with its own length and height, in `unit`. */
  walls?: WallInput[];
  doors: number;
  windows: number;
  /** Door width and height in `unit`; the standard size when unset. */
  doorSize?: Pair;
  windowSize?: Pair;
  unitId?: string;
  wastePercent: number;
  mortarMix?: MixRatio;
  leafCount?: number;
}

export type FieldError = { field: string; message: string };

type Rule = { min: number; max: number; integer?: boolean; required?: boolean };

/** Reads one typed number, with a plain reason when it cannot be used. */
function readNumber(
  raw: Record<string, string>,
  errors: FieldError[],
  field: string,
  label: string,
  { min, max, integer, required }: Rule,
): number {
  const text = (raw[field] ?? "").trim();
  if (text === "") {
    if (required) errors.push({ field, message: `Enter the ${label}.` });
    return 0;
  }
  const value = Number(text.replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(value)) {
    errors.push({ field, message: `The ${label} must be a number.` });
    return 0;
  }
  if (integer && !Number.isInteger(value)) {
    errors.push({ field, message: `The ${label} must be a whole number.` });
    return 0;
  }
  if (value < min || value > max) {
    errors.push({
      field,
      message:
        min > 0 && value <= 0
          ? `The ${label} must be more than 0.`
          : `The ${label} must be between ${min} and ${max.toLocaleString("en")}.`,
    });
    return 0;
  }
  return value;
}

/** Reads the form's numbers and says plainly which ones cannot be used. */
export function validateInput(
  raw: Record<string, string>,
  unit: Unit = "m",
): {
  errors: FieldError[];
  values: Omit<BlockCalculatorInput, "market" | "unit" | "unitId">;
} {
  const errors: FieldError[] = [];
  const limit = LIMITS[unit];
  const read = (field: string, label: string, rule: Rule) =>
    readNumber(raw, errors, field, label, rule);
  const length = read("length", "total wall length", { min: 0.01, max: limit.length, required: true });
  const height = read("height", "wall height", { min: 0.01, max: limit.height, required: true });
  const doors = read("doors", "number of doors", { min: 0, max: 1000, integer: true });
  const windows = read("windows", "number of windows", { min: 0, max: 1000, integer: true });
  const wastePercent = read("waste", "waste allowance", { min: 0, max: 30 });
  return {
    errors,
    values: {
      length,
      height,
      doors,
      windows,
      wastePercent: (raw.waste ?? "").trim() === "" ? 5 : wastePercent,
    },
  };
}

/** Reads each wall row; every row needs both a length and a height. */
export function validateWalls(
  rows: Array<{ length: string; height: string }>,
  unit: Unit = "m",
): { errors: FieldError[]; walls: WallInput[] } {
  const errors: FieldError[] = [];
  const limit = LIMITS[unit];
  const walls = rows.map((row, i) => {
    const raw = { [`wall-${i}-length`]: row.length, [`wall-${i}-height`]: row.height };
    return {
      length: readNumber(raw, errors, `wall-${i}-length`, `length of wall ${i + 1}`, {
        min: 0.01,
        max: limit.length,
        required: true,
      }),
      height: readNumber(raw, errors, `wall-${i}-height`, `height of wall ${i + 1}`, {
        min: 0.01,
        max: limit.height,
        required: true,
      }),
    };
  });
  if (rows.length === 0) errors.push({ field: "wall-add", message: "Add at least one wall." });
  return { errors, walls };
}

/** Reads the door and window sizes; blank boxes keep the standard size. */
export function validateOpeningSizes(
  raw: Record<string, string>,
  unit: Unit = "m",
): { errors: FieldError[]; door: Pair; window: Pair } {
  const errors: FieldError[] = [];
  const std = OPENINGS[unit];
  const rule = { min: 0.01, max: LIMITS[unit].opening };
  const read = (field: string, label: string, fallback: number) =>
    (raw[field] ?? "").trim() === "" ? fallback : readNumber(raw, errors, field, label, rule);
  return {
    errors,
    door: [read("door-w", "door width", std.door[0]), read("door-h", "door height", std.door[1])],
    window: [
      read("window-w", "window width", std.window[0]),
      read("window-h", "window height", std.window[1]),
    ],
  };
}

/** Reads the optional prices; a blank box means that item is not priced. */
export function validatePrices(raw: Record<string, string>): {
  errors: FieldError[];
  prices: { block: number | null; cement: number | null; sand: number | null };
} {
  const errors: FieldError[] = [];
  const read = (field: string, label: string) =>
    (raw[field] ?? "").trim() === ""
      ? null
      : readNumber(raw, errors, field, label, { min: 0, max: 1e12 });
  return {
    errors,
    prices: {
      block: read("price-block", "price per block"),
      cement: read("price-cement", "price per cement bag"),
      sand: read("price-sand", "sand price"),
    },
  };
}

/** The engine call the widget makes, exposed so tests can hold it to the engine. */
export function calculateBlocks(input: BlockCalculatorInput): MasonryCalculationResult {
  const market = resolveEmbedMarket(input.market);
  const sizes = OPENINGS[input.unit];
  const door = input.doorSize ?? sizes.door;
  const window = input.windowSize ?? sizes.window;
  const openings: MasonryOpening[] = [];
  if (input.doors > 0)
    openings.push({ id: "doors", description: "Doors", widthM: door[0], heightM: door[1], quantity: input.doors });
  if (input.windows > 0)
    openings.push({
      id: "windows",
      description: "Windows",
      widthM: window[0],
      heightM: window[1],
      quantity: input.windows,
    });
  // Walls of different heights: the engine reads length x height, so the
  // summed face area goes in as a length against a height of one unit. The
  // conversion to metres squares the same way, so feet stay feet.
  const walls = input.walls?.filter((w) => w.length > 0 && w.height > 0);
  const useWalls = Boolean(input.walls);
  return calculateMasonryTakeoff({
    marketCode: market,
    wallLengthM: useWalls ? (walls ?? []).reduce((sum, w) => sum + w.length * w.height, 0) : input.length,
    wallHeightM: useWalls ? 1 : input.height,
    wallCount: 1,
    lengthUnit: input.unit,
    selectedUnitId: input.unitId,
    wastePercent: input.wastePercent,
    mortarMixRatio: input.mortarMix,
    leafCount: input.leafCount ?? defaultLeafCountFor(market),
    openings,
  });
}

export interface CostLine {
  label: string;
  quantity: number;
  price: number;
  amount: number;
}

/** What the reader's own prices come to. Lines without a price are left out. */
export function costFromPrices(
  result: MasonryCalculationResult,
  prices: { block: number | null; cement: number | null; sand: number | null },
  sandPer: "m3" | "tonne" = "m3",
): { lines: CostLine[]; total: number } {
  const lines: CostLine[] = [];
  const add = (label: string, quantity: number, price: number | null) => {
    if (price === null) return;
    lines.push({ label, quantity, price, amount: quantity * price });
  };
  add("Blocks", result.unitsRequiredGross, prices.block);
  add("Cement", result.cementBagsRequired, prices.cement);
  add("Sand", sandPer === "tonne" ? result.sandWeightTonnes : result.sandVolumeM3, prices.sand);
  return { lines, total: lines.reduce((sum, l) => sum + l.amount, 0) };
}

const fmt = (value: number, digits = 2) =>
  value.toLocaleString("en", { maximumFractionDigits: digits });

export function formatMoney(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat("en", { style: "currency", currency, maximumFractionDigits: 2 }).format(value);
  } catch {
    return `${currency} ${fmt(value)}`;
  }
}

const shortName = (name: string) => name.replace(/\s*\(.*\)$/, "");

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: Record<string, string> = {},
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  if (text !== undefined) node.textContent = text;
  return node;
}

export interface MountOptions {
  market?: string | null;
  /** Where to post the frame's height. Defaults to the parent window. */
  postTarget?: Pick<Window, "postMessage"> | null;
  theme?: EmbedTheme;
  accent?: string | null;
  /** Start in metres or feet; the market decides when unset. */
  unit?: Unit | null;
  /** Offer the reader's own price boxes. On unless set to false. */
  prices?: boolean;
  /** Values from the frame's address; a complete wall calculates at once. */
  prefill?: EmbedPrefill;
  clipboard?: Pick<Clipboard, "writeText"> | null;
  print?: () => void;
}

interface Field {
  wrap: HTMLDivElement;
  input: HTMLInputElement;
  err: HTMLParagraphElement;
  baseDescribedBy: string[];
}

export function mountBlockCalculator(root: HTMLElement, options: MountOptions = {}) {
  const market = resolveEmbedMarket(options.market);
  const config = resolveMarketMasonryConfig(market);
  const currency = embedCurrency(market);
  const marketUnit: Unit = IMPERIAL_MARKETS.has(market) ? "ft" : "m";
  const startUnit: Unit = options.unit === "m" || options.unit === "ft" ? options.unit : marketUnit;
  let unit: Unit = startUnit;
  const defaultLeaves = defaultLeafCountFor(market);
  const pricesOn = options.prices !== false;
  const prefill = options.prefill ?? {};

  root.textContent = "";
  root.classList.add("fx");
  root.style.removeProperty("--fx-accent");
  root.style.removeProperty("--fx-on-accent");
  root.dataset.theme = options.theme ?? "light";
  const accent = normalizeAccent(options.accent);
  if (accent) {
    root.style.setProperty("--fx-accent", accent);
    root.style.setProperty("--fx-on-accent", textOnAccent(accent));
  }

  const heading = el("h1", { class: "fx-title" }, "Block and cement calculator");
  const intro = el(
    "p",
    { class: "fx-intro" },
    `Blocks, mortar cement and sand for a wall in ${config.countryName}, using the ${shortName(config.defaultUnit.name)} and ${config.cementBagWeightKg} kg cement bags.`,
  );

  const form = el("form", { class: "fx-form", novalidate: "" });
  const errorSummary = el("div", { class: "fx-errors", role: "alert", hidden: "" });
  const fields = new Map<string, Field>();

  const makeField = (name: string, label: string, attrs: Record<string, string>, hint?: string): Field => {
    const id = `fx-${name}`;
    const wrap = el("div", { class: "fx-field" });
    const input = el("input", { id, name, inputmode: "decimal", autocomplete: "off", ...attrs });
    wrap.append(el("label", { for: id }, label), input);
    const baseDescribedBy: string[] = [];
    if (hint) {
      const hintEl = el("p", { id: `${id}-hint`, class: "fx-hint" }, hint);
      wrap.append(hintEl);
      baseDescribedBy.push(hintEl.id);
    }
    const err = el("p", { id: `${id}-error`, class: "fx-error", hidden: "" });
    wrap.append(err);
    if (baseDescribedBy.length) input.setAttribute("aria-describedby", baseDescribedBy.join(" "));
    const f = { wrap, input, err, baseDescribedBy };
    fields.set(name, f);
    return f;
  };
  const setLabel = (f: Field, text: string) => {
    f.wrap.querySelector("label")!.textContent = text;
  };
  const makeSelect = (name: string, label: string, choices: Array<[string, string]>, value: string) => {
    const wrap = el("div", { class: "fx-field" });
    const select = el("select", { id: `fx-${name}`, name });
    for (const [v, text] of choices) select.append(el("option", { value: v }, text));
    select.value = value;
    wrap.append(el("label", { for: select.id }, label), select);
    return { wrap, select };
  };

  const unitLabel = () => unit;
  const { wrap: unitWrap, select: unitSelect } = makeSelect(
    "unit",
    "Measure in",
    [
      ["m", "Metres"],
      ["ft", "Feet"],
    ],
    unit,
  );

  // How the walls are entered: one total, or wall by wall.
  let mode: "total" | "walls" = prefill.walls ? "walls" : "total";
  const modeSet = el("fieldset", { class: "fx-mode" });
  modeSet.append(el("legend", {}, "Enter the walls"));
  const modeRadio = (value: "total" | "walls", text: string) => {
    const label = el("label", { class: "fx-radio" });
    const input = el("input", { type: "radio", name: "mode", value });
    input.checked = mode === value;
    label.append(input, ` ${text}`);
    modeSet.append(label);
    return input;
  };
  const modeTotal = modeRadio("total", "All walls added up");
  const modeWalls = modeRadio("walls", "Wall by wall");

  const totalBox = el("div", { class: "fx-total" });
  const length = makeField(
    "length",
    `Total wall length (${unitLabel()})`,
    { placeholder: unit === "ft" ? "e.g. 240" : "e.g. 73" },
    "All the walls added up, each wall counted once.",
  );
  const height = makeField("height", `Wall height (${unitLabel()})`, { placeholder: unit === "ft" ? "e.g. 10" : "e.g. 3" });
  totalBox.append(length.wrap, height.wrap);

  const wallsBox = el("div", { class: "fx-walls" });
  const wallList = el("ol", { class: "fx-wall-list" });
  const addWall = el("button", { type: "button", class: "fx-secondary", id: "fx-wall-add" }, "Add a wall");
  const wallTotal = el("p", { class: "fx-hint", "aria-live": "polite" });
  wallsBox.append(wallList, addWall, wallTotal);
  let wallRows: Array<{ li: HTMLLIElement; length: Field; height: Field }> = [];

  const renumberWalls = () => {
    wallRows.forEach((row, i) => {
      // Rebuild the field keys so errors always name the wall on screen.
      fields.delete(row.length.input.name);
      fields.delete(row.height.input.name);
      for (const [f, part] of [
        [row.length, "length"],
        [row.height, "height"],
      ] as const) {
        const name = `wall-${i}-${part}`;
        f.input.name = name;
        f.input.id = `fx-${name}`;
        f.err.id = `fx-${name}-error`;
        f.wrap.querySelector("label")!.setAttribute("for", f.input.id);
        setLabel(f, `Wall ${i + 1} ${part} (${unitLabel()})`);
        fields.set(name, f);
      }
      const remove = row.li.querySelector<HTMLButtonElement>(".fx-remove")!;
      remove.textContent = `Remove wall ${i + 1}`;
      remove.disabled = wallRows.length === 1;
    });
    addWall.disabled = wallRows.length >= MAX_WALLS;
    addWall.textContent = wallRows.length >= MAX_WALLS ? `Up to ${MAX_WALLS} walls` : "Add a wall";
  };
  const appendWall = (values: Partial<Record<"length" | "height", string>> = {}) => {
    if (wallRows.length >= MAX_WALLS) return null;
    const i = wallRows.length;
    const li = el("li", { class: "fx-wall" });
    const l = makeField(`wall-${i}-length`, "", { value: values.length ?? "" });
    const h = makeField(`wall-${i}-height`, "", {
      value: values.height ?? wallRows[i - 1]?.height.input.value ?? "",
    });
    const remove = el("button", { type: "button", class: "fx-remove" });
    const row = { li, length: l, height: h };
    remove.addEventListener("click", () => {
      const at = wallRows.indexOf(row);
      if (wallRows.length === 1 || at < 0) return;
      fields.delete(l.input.name);
      fields.delete(h.input.name);
      li.remove();
      wallRows.splice(at, 1);
      renumberWalls();
      (wallRows[Math.min(at, wallRows.length - 1)].length.input).focus();
      onEdit();
    });
    const pair = el("div", { class: "fx-row" });
    pair.append(l.wrap, h.wrap);
    li.append(pair, remove);
    wallList.append(li);
    wallRows.push(row);
    renumberWalls();
    return row;
  };
  addWall.addEventListener("click", () => {
    const row = appendWall();
    row?.length.input.focus();
    reportHeight();
  });

  const doors = makeField("doors", "Doors", { inputmode: "numeric", value: "0" });
  const windows = makeField("windows", "Windows", { inputmode: "numeric", value: "0" });
  const openingNote = el("p", { class: "fx-hint", id: "fx-openings-hint" });
  for (const f of [doors, windows]) {
    f.baseDescribedBy.push("fx-openings-hint");
    f.input.setAttribute("aria-describedby", "fx-openings-hint");
  }

  const sizes = el("details", { class: "fx-more" });
  sizes.append(el("summary", {}, "Change door and window sizes"));
  const doorW = makeField("door-w", "", {});
  const doorH = makeField("door-h", "", {});
  const winW = makeField("window-w", "", {});
  const winH = makeField("window-h", "", {});
  const sizeRows = [el("div", { class: "fx-row" }), el("div", { class: "fx-row" })];
  sizeRows[0].append(doorW.wrap, doorH.wrap);
  sizeRows[1].append(winW.wrap, winH.wrap);
  sizes.append(...sizeRows);
  const setStandardSizes = () => {
    const s = OPENINGS[unit];
    doorW.input.value = String(s.door[0]);
    doorH.input.value = String(s.door[1]);
    winW.input.value = String(s.window[0]);
    winH.input.value = String(s.window[1]);
  };
  const readSizes = () =>
    validateOpeningSizes(
      {
        "door-w": doorW.input.value,
        "door-h": doorH.input.value,
        "window-w": winW.input.value,
        "window-h": winH.input.value,
      },
      unit,
    );
  const openingHint = () => {
    const { door, window } = readSizes();
    return `Each door is taken as ${fmt(door[0])} x ${fmt(door[1])} ${unitLabel()} and each window as ${fmt(window[0])} x ${fmt(window[1])} ${unitLabel()}.`;
  };

  const { wrap: blockWrap, select: blockSelect } = makeSelect(
    "block",
    "Block or brick",
    config.availableUnits.map((u) => [u.id, u.name]),
    config.defaultUnit.id,
  );
  const activeUnit = () => config.availableUnits.find((u) => u.id === blockSelect.value) ?? config.defaultUnit;

  const build = el("details", { class: "fx-more" });
  build.append(el("summary", {}, "Wall build and mortar"));
  const { wrap: leavesWrap, select: leavesSelect } = makeSelect(
    "leaves",
    "Wall thickness",
    [
      ["1", "Single leaf (one block thick)"],
      ["2", "Two leaves (cavity or double wall)"],
    ],
    String(defaultLeaves),
  );
  const { wrap: mixWrap, select: mixSelect } = makeSelect(
    "mix",
    "Mortar mix (cement : sand)",
    MIX_RATIOS.map((r) => [r, r]),
    activeUnit().standardMixRatio,
  );
  let mixTouched = false;
  mixSelect.addEventListener("change", () => {
    mixTouched = true;
  });
  const mixHint = el("p", { class: "fx-hint" });
  const setMixHint = () => {
    mixHint.textContent = `The usual mix for the ${shortName(activeUnit().name)} is ${activeUnit().standardMixRatio}.`;
  };
  blockSelect.addEventListener("change", () => {
    if (!mixTouched) mixSelect.value = activeUnit().standardMixRatio;
    setMixHint();
  });
  setMixHint();
  const waste = makeField("waste", "Waste allowance (%)", { value: "5" });
  build.append(leavesWrap, mixWrap, mixHint, waste.wrap);

  let priceBlock: Field | null = null;
  let priceCement: Field | null = null;
  let priceSand: Field | null = null;
  let sandPerSelect: HTMLSelectElement | null = null;
  const priceBox = el("details", { class: "fx-more" });
  if (pricesOn) {
    priceBox.append(el("summary", {}, `Add your prices (optional, ${currency})`));
    priceBlock = makeField("price-block", `Price per block (${currency})`, {});
    priceCement = makeField("price-cement", `Price per cement bag (${currency})`, {});
    priceSand = makeField("price-sand", `Sand price (${currency})`, {});
    const per = makeSelect(
      "sand-per",
      "Sand priced per",
      [
        ["m3", "Cubic metre (m³)"],
        ["tonne", "Tonne"],
      ],
      "m3",
    );
    sandPerSelect = per.select;
    priceBox.append(
      el("p", { class: "fx-hint" }, "Use your supplier's prices. Leave a box empty to skip that item."),
      priceBlock.wrap,
      priceCement.wrap,
      el("div", { class: "fx-row" }),
    );
    priceBox.lastElementChild!.append(priceSand.wrap, per.wrap);
  }

  const openingsRow = el("div", { class: "fx-row" });
  openingsRow.append(doors.wrap, windows.wrap);
  const actions = el("div", { class: "fx-actions" });
  const submit = el("button", { type: "submit", class: "fx-submit" }, "Calculate");
  const reset = el("button", { type: "button", class: "fx-secondary" }, "Start again");
  actions.append(submit, reset);
  form.append(errorSummary, unitWrap, modeSet, totalBox, wallsBox, openingsRow, openingNote, sizes, blockWrap, build);
  if (pricesOn) form.append(priceBox);
  form.append(actions);

  const results = el("section", { class: "fx-results", "aria-live": "polite", "aria-label": "Results" });
  const credit = el("p", { class: "fx-credit" });
  const creditLink = el("a", { href: attributionUrl(market, "iframe"), target: "_blank", rel: "noopener" }, "FRELUX");
  credit.append("Calculator by ", creditLink, " · full takeoff, prices and plans");
  root.append(heading, intro, form, results, credit);

  const showMode = () => {
    totalBox.hidden = mode !== "total";
    wallsBox.hidden = mode !== "walls";
    if (mode === "walls" && wallRows.length === 0) {
      appendWall({ length: length.input.value, height: height.input.value });
    }
  };
  const relabel = () => {
    setLabel(length, `Total wall length (${unitLabel()})`);
    setLabel(height, `Wall height (${unitLabel()})`);
    length.input.placeholder = unit === "ft" ? "e.g. 240" : "e.g. 73";
    height.input.placeholder = unit === "ft" ? "e.g. 10" : "e.g. 3";
    setLabel(doorW, `Door width (${unitLabel()})`);
    setLabel(doorH, `Door height (${unitLabel()})`);
    setLabel(winW, `Window width (${unitLabel()})`);
    setLabel(winH, `Window height (${unitLabel()})`);
    renumberWalls();
    openingNote.textContent = openingHint();
  };

  let lastResult: { result: MasonryCalculationResult; summary: string } | null = null;
  const clearResults = () => {
    results.textContent = "";
    lastResult = null;
    reportHeight();
  };

  for (const radio of [modeTotal, modeWalls])
    radio.addEventListener("change", () => {
      mode = modeWalls.checked ? "walls" : "total";
      showMode();
      showErrors([], false);
      clearResults();
    });
  unitSelect.addEventListener("change", () => {
    unit = unitSelect.value === "ft" ? "ft" : "m";
    setStandardSizes();
    relabel();
    showErrors([], false);
    clearResults();
  });

  const showErrors = (errors: FieldError[], focus = true) => {
    for (const f of fields.values()) {
      f.input.removeAttribute("aria-invalid");
      f.err.hidden = true;
      f.err.textContent = "";
      if (f.baseDescribedBy.length) f.input.setAttribute("aria-describedby", f.baseDescribedBy.join(" "));
      else f.input.removeAttribute("aria-describedby");
    }
    errorSummary.textContent = "";
    errorSummary.hidden = errors.length === 0;
    if (!errors.length) return;
    errorSummary.append(
      el("p", {}, errors.length === 1 ? "Fix this to calculate:" : `Fix these ${errors.length} to calculate:`),
    );
    const list = el("ul");
    for (const error of errors) {
      const f = fields.get(error.field);
      if (f) {
        f.input.setAttribute("aria-invalid", "true");
        f.err.hidden = false;
        f.err.textContent = error.message;
        f.input.setAttribute("aria-describedby", [f.err.id, ...f.baseDescribedBy].join(" "));
        // Open the folded section so the reader can see the box to fix.
        const fold = f.wrap.closest("details");
        if (fold) fold.open = true;
      }
      const item = el("li");
      item.append(el("a", { href: `#fx-${error.field}` }, error.message));
      list.append(item);
    }
    errorSummary.append(list);
    if (focus) (fields.get(errors[0].field)?.input ?? addWall).focus();
  };

  const readAll = () => {
    const raw: Record<string, string> = {};
    for (const [name, f] of fields) raw[name] = f.input.value;
    const base = validateInput(
      mode === "walls" ? { ...raw, length: "1", height: "1" } : raw,
      unit,
    );
    const wallCheck =
      mode === "walls"
        ? validateWalls(
            wallRows.map((r) => ({ length: r.length.input.value, height: r.height.input.value })),
            unit,
          )
        : null;
    const sizeCheck = readSizes();
    const priceCheck = validatePrices(raw);
    // Errors are listed in the order the boxes appear on screen.
    const position = (field: string) => {
      const input = fields.get(field)?.input ?? (field === "wall-add" ? addWall : null);
      return input;
    };
    const errors = [
      ...base.errors,
      ...(wallCheck?.errors ?? []),
      ...sizeCheck.errors,
      ...(pricesOn ? priceCheck.errors : []),
    ].sort((a, b) => {
      const x = position(a.field);
      const y = position(b.field);
      if (!x || !y || x === y) return 0;
      return x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1;
    });
    return { errors, base: base.values, walls: wallCheck?.walls, sizeCheck, prices: priceCheck.prices };
  };

  const describeWalls = (walls: WallInput[] | undefined, area: string) =>
    walls
      ? `${walls.length} wall${walls.length === 1 ? "" : "s"}, ${area}`
      : area;

  const render = (
    result: MasonryCalculationResult,
    values: ReturnType<typeof readAll>,
  ) => {
    const wastePct = values.base.wastePercent;
    const leaves = result.leafCount;
    results.textContent = "";
    results.append(el("h2", {}, "You need"));
    const dl = el("dl", { class: "fx-list" });
    const summary: string[] = [`Block and cement calculator (${config.countryName})`];
    const add = (term: string, value: string, note?: string) => {
      const item = el("div", { class: "fx-item" });
      item.append(el("dt", {}, term), el("dd", {}, value));
      if (note) item.append(el("dd", { class: "fx-note" }, note));
      dl.append(item);
      summary.push(`${term}: ${value}${note ? ` (${note})` : ""}`);
    };
    add(
      shortName(result.unit.name),
      `${fmt(result.unitsRequiredGross, 0)}`,
      `${fmt(result.unitsPerM2Effective)} per m² of wall${leaves > 1 ? ` (${leaves} leaves)` : ""}, plus ${fmt(wastePct, 1)}% waste`,
    );
    const mix = values.base.mortarMix ?? result.unit.standardMixRatio;
    add(`Cement (${result.cementBagWeightKg} kg bags)`, `${fmt(result.cementBagsRequired, 0)} bags`, `For ${mix} mortar`);
    add("Sharp sand", `${fmt(result.sandVolumeM3)} m³`, `About ${fmt(result.sandWeightTonnes)} tonnes`);
    add(
      "Wall area after openings",
      `${fmt(result.netWallAreaM2)} m²`,
      describeWalls(
        values.walls,
        `${fmt(result.grossWallAreaM2)} m² less ${fmt(result.openingsAreaM2)} m² of doors and windows`,
      ),
    );
    add(
      "Water for mixing",
      `About ${fmt(result.waterLiters, 0)} litres`,
      `Mason about ${fmt(result.estimatedLaborHours.masonHours, 0)} hours, helper about ${fmt(result.estimatedLaborHours.helperHours, 0)} hours`,
    );
    results.append(dl);

    if (pricesOn) {
      const sandPer = sandPerSelect?.value === "tonne" ? "tonne" : "m3";
      const cost = costFromPrices(result, values.prices, sandPer);
      if (cost.lines.length) {
        const box = el("section", { class: "fx-cost", "aria-label": "Cost with your prices" });
        box.append(el("h3", {}, "Cost with your prices"));
        const table = el("table");
        const body = el("tbody");
        for (const line of cost.lines) {
          const tr = el("tr");
          const qty =
            line.label === "Sand"
              ? `${fmt(line.quantity)} ${sandPer === "tonne" ? "t" : "m³"}`
              : fmt(line.quantity, 0);
          tr.append(
            el("th", { scope: "row" }, line.label),
            el("td", {}, `${qty} x ${formatMoney(line.price, currency)}`),
            el("td", {}, formatMoney(line.amount, currency)),
          );
          body.append(tr);
          summary.push(`${line.label} cost: ${formatMoney(line.amount, currency)}`);
        }
        const total = el("tr", { class: "fx-total-row" });
        total.append(el("th", { scope: "row" }, "Total"), el("td"), el("td", {}, formatMoney(cost.total, currency)));
        body.append(total);
        table.append(body);
        box.append(table);
        const unpriced = (["Blocks", "Cement", "Sand"] as const).filter(
          (name) => !cost.lines.some((l) => l.label === name),
        );
        box.append(
          el(
            "p",
            { class: "fx-fine" },
            `Prices you entered, not FRELUX market prices.${unpriced.length ? ` Not priced: ${unpriced.join(", ").toLowerCase()}.` : ""} Transport and labour are not included.`,
          ),
        );
        results.append(box);
        summary.push(`Total with my prices: ${formatMoney(cost.total, currency)}`);
      }
    }

    for (const notice of result.notices) results.append(el("p", { class: "fx-notice" }, notice.message));
    results.append(
      el("p", { class: "fx-fine" }, "Mortar only: no concrete, lintels or plaster. Counts are rounded up to whole blocks and bags."),
    );
    const tools = el("div", { class: "fx-actions" });
    const copyBtn = el("button", { type: "button", class: "fx-secondary" }, "Copy results");
    const printBtn = el("button", { type: "button", class: "fx-secondary" }, "Print");
    const status = el("p", { class: "fx-hint", role: "status" });
    copyBtn.addEventListener("click", async () => {
      const clip =
        options.clipboard !== undefined
          ? options.clipboard
          : typeof navigator !== "undefined"
            ? navigator.clipboard
            : null;
      try {
        if (!clip) throw new Error("no clipboard");
        await clip.writeText(lastResult?.summary ?? "");
        status.textContent = "Results copied.";
      } catch {
        status.textContent = "Your browser blocked copying. Select the results and copy them.";
      }
    });
    printBtn.addEventListener("click", () => (options.print ?? (() => window.print()))());
    tools.append(copyBtn, printBtn);
    const full = el(
      "a",
      { href: attributionUrl(market, "iframe"), target: "_blank", rel: "noopener", class: "fx-full" },
      "Open the full takeoff on FRELUX",
    );
    results.append(tools, status, full);
    summary.push("Quantities from FRELUX, freluxtools.com");
    lastResult = { result, summary: summary.join("\n") };
    reportHeight();
  };

  const stale = el("p", { class: "fx-stale", hidden: "" }, "Some boxes cannot be used yet. Press Calculate to see what to fix.");
  form.insertBefore(stale, actions);

  /** Runs the calculation; `explicit` means the reader pressed Calculate. */
  const compute = (explicit: boolean) => {
    const values = readAll();
    if (values.errors.length) {
      if (explicit) {
        showErrors(values.errors);
        stale.hidden = true;
        clearResults();
      } else if (lastResult) {
        stale.hidden = false;
        reportHeight();
      }
      return null;
    }
    stale.hidden = true;
    showErrors([], false);
    values.base.mortarMix = mixSelect.value as MixRatio;
    values.base.leafCount = Number(leavesSelect.value) || defaultLeaves;
    const result = calculateBlocks({
      ...values.base,
      walls: values.walls,
      doorSize: values.sizeCheck.door,
      windowSize: values.sizeCheck.window,
      market,
      unit,
      unitId: blockSelect.value || undefined,
    });
    render(result, values);
    return result;
  };

  const updateWallTotal = () => {
    if (mode !== "walls") return;
    const check = validateWalls(
      wallRows.map((r) => ({ length: r.length.input.value, height: r.height.input.value })),
      unit,
    );
    const measured = check.walls.filter((w) => w.length > 0 && w.height > 0);
    const area = measured.reduce((s, w) => s + w.length * w.height, 0);
    wallTotal.textContent = measured.length
      ? `${measured.length} of ${wallRows.length} walls measured, ${fmt(area)} ${unit === "ft" ? "ft²" : "m²"} of wall face.`
      : "";
  };
  function onEdit() {
    openingNote.textContent = openingHint();
    updateWallTotal();
    // Once there is an answer on screen, keep it in step with the boxes.
    if (lastResult) compute(false);
  }
  form.addEventListener("input", (event) => {
    if ((event.target as HTMLElement).getAttribute("name") === "mode") return;
    onEdit();
  });
  form.addEventListener("change", (event) => {
    const name = (event.target as HTMLElement).getAttribute("name");
    if (name === "unit" || name === "mode") return;
    if ((event.target as HTMLElement).tagName === "SELECT") onEdit();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    compute(true);
  });

  const resetAll = () => {
    unit = startUnit;
    unitSelect.value = unit;
    mode = "total";
    modeTotal.checked = true;
    for (const row of wallRows) {
      fields.delete(row.length.input.name);
      fields.delete(row.height.input.name);
      row.li.remove();
    }
    wallRows = [];
    length.input.value = "";
    height.input.value = "";
    doors.input.value = "0";
    windows.input.value = "0";
    waste.input.value = "5";
    blockSelect.value = config.defaultUnit.id;
    leavesSelect.value = String(defaultLeaves);
    mixTouched = false;
    mixSelect.value = activeUnit().standardMixRatio;
    setMixHint();
    for (const f of [priceBlock, priceCement, priceSand]) if (f) f.input.value = "";
    if (sandPerSelect) sandPerSelect.value = "m3";
    for (const d of root.querySelectorAll("details")) d.open = false;
    setStandardSizes();
    showMode();
    relabel();
    showErrors([], false);
    stale.hidden = true;
    clearResults();
    length.input.focus();
  };
  reset.addEventListener("click", resetAll);

  setStandardSizes();

  // Prefill from the frame's address, e.g. ?length=40&height=3 or ?walls=10x3,6x2.7
  const pre = (f: Field, key: keyof EmbedPrefill) => {
    if (prefill[key] !== undefined) f.input.value = prefill[key]!.slice(0, 40);
  };
  pre(length, "length");
  pre(height, "height");
  pre(doors, "doors");
  pre(windows, "windows");
  pre(waste, "waste");
  if (prefill.block && config.availableUnits.some((u) => u.id === prefill.block)) {
    blockSelect.value = prefill.block;
    mixSelect.value = activeUnit().standardMixRatio;
    setMixHint();
  }
  if (prefill.mix && (MIX_RATIOS as string[]).includes(prefill.mix)) {
    mixSelect.value = prefill.mix;
    mixTouched = true;
  }
  if (prefill.leaves === "1" || prefill.leaves === "2") leavesSelect.value = prefill.leaves;
  if (prefill.walls) {
    for (const part of prefill.walls.split(",").slice(0, MAX_WALLS)) {
      const [l = "", h = ""] = part.split(/x/i);
      appendWall({ length: l.trim(), height: h.trim() });
    }
  }
  showMode();
  relabel();
  updateWallTotal();

  const target =
    options.postTarget !== undefined
      ? options.postTarget
      : typeof window !== "undefined" && window.parent !== window
        ? window.parent
        : null;
  let lastHeight = -1;
  function reportHeight() {
    if (!target) return;
    const h = Math.ceil(root.getBoundingClientRect().height || root.scrollHeight || 0);
    if (h === lastHeight) return;
    lastHeight = h;
    target.postMessage({ type: EMBED_HEIGHT_MESSAGE, height: h }, "*");
  }
  let observer: ResizeObserver | null = null;
  if (typeof ResizeObserver !== "undefined") {
    observer = new ResizeObserver(() => reportHeight());
    observer.observe(root);
  }
  for (const d of [sizes, build, priceBox]) d.addEventListener("toggle", () => reportHeight());

  const hasPrefilledWall = prefill.walls || (prefill.length && prefill.height);
  if (hasPrefilledWall && !compute(false)) showErrors(readAll().errors, false);
  reportHeight();

  return {
    market,
    currency,
    destroy() {
      observer?.disconnect();
      root.textContent = "";
      // Leave the host element as it was found, so a remount starts clean.
      root.classList.remove("fx");
      delete root.dataset.theme;
      root.style.removeProperty("--fx-accent");
      root.style.removeProperty("--fx-on-accent");
    },
  };
}
