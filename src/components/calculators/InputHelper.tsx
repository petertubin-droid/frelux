import { useId } from "react";
import { HelpCircle } from "lucide-react";

import {
  DEFAULT_MIX_PRESET,
  MIX_PRESETS,
  guidanceFor,
  mixPresetForParts,
  type FieldGuidance,
  type GuidanceKey,
} from "@/config/input-guidance";
import { classNames } from "@/lib/utils";

/**
 * The shared input helper every calculator uses.
 *
 * A calculator field is obvious to the person who wrote it and opaque to the
 * person who needs it. "Mix cement parts" is not a question a first-time
 * builder can answer, and three blank boxes that look like an exam are where a
 * visitor leaves. So each field can carry its own explanation, an example in
 * the unit it expects, and where one honestly exists, a typical value the
 * reader can accept with one click.
 *
 * The disclosure is a real <details> element: it opens without JavaScript, it
 * is keyboard accessible, and the words are in the HTML for a crawler. The
 * explanation never replaces the input, it sits under it, so the calculator
 * still works for someone who already knows the answer.
 */

export interface FieldHelperProps {
  /** Registry key, or a one-off guidance object for a page-specific field. */
  guidance?: GuidanceKey | FieldGuidance;
  /** Called when the reader accepts the typical value. Omit to hide the chip. */
  onUseTypical?: (value: string) => void;
  /** The value currently in the field, so the chip hides once it is applied. */
  currentValue?: string;
  className?: string;
}

function resolveGuidance(
  guidance: GuidanceKey | FieldGuidance | undefined,
): FieldGuidance | undefined {
  if (!guidance) return undefined;
  return typeof guidance === "string" ? guidanceFor(guidance) : guidance;
}

export function FieldHelper({
  guidance,
  onUseTypical,
  currentValue,
  className,
}: FieldHelperProps) {
  const resolved = resolveGuidance(guidance);
  const id = useId();
  if (!resolved) return null;

  const typical = resolved.typical;
  const showChip =
    Boolean(onUseTypical) &&
    Boolean(typical) &&
    String(currentValue ?? "").trim() !== String(typical);

  return (
    <details
      className={classNames(
        "group mt-1 rounded-lg border border-border/70 bg-muted/40 px-2.5 py-1.5 text-xs",
        className,
      )}
      data-testid={`field-helper-${resolved.key}`}
    >
      <summary
        className="flex cursor-pointer list-none items-center gap-1.5 font-medium text-muted-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary"
        aria-describedby={id}
      >
        <HelpCircle aria-hidden="true" className="h-3.5 w-3.5 shrink-0" />
        What is {resolved.label.toLowerCase()}?
      </summary>
      <div
        id={id}
        className="mt-1.5 space-y-1.5 leading-relaxed text-muted-foreground"
      >
        <p>{resolved.what}</p>
        <p>
          <span className="font-medium text-foreground">Example: </span>
          {resolved.example}
        </p>
        {resolved.why ? (
          <p>
            <span className="font-medium text-foreground">
              Why it matters:{" "}
            </span>
            {resolved.why}
          </p>
        ) : null}
        {showChip ? (
          <button
            type="button"
            onClick={() => onUseTypical?.(String(typical))}
            className="inline-flex items-center gap-1 rounded-full border border-primary/40 bg-primary/10 px-2.5 py-1 text-[11px] font-medium text-primary transition-colors hover:bg-primary/20"
          >
            Use {typical}
            {resolved.unit ? ` ${resolved.unit}` : ""} (typical)
          </button>
        ) : null}
      </div>
    </details>
  );
}

/**
 * A labelled input with the helper underneath, for pages that render their own
 * fields rather than the shared specialty fields.
 */
export function GuidedField({
  label,
  value,
  onChange,
  guidance,
  placeholder,
  unit,
  type = "text",
  min,
  step = "any",
  inputMode,
  id,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  guidance?: GuidanceKey | FieldGuidance;
  placeholder?: string;
  unit?: string;
  type?: "text" | "number";
  min?: string | number;
  step?: string | number;
  inputMode?: "decimal" | "numeric" | "text";
  id?: string;
}) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const resolved = resolveGuidance(guidance);

  return (
    <div className="grid gap-1 text-sm font-medium">
      <label className="grid gap-1" htmlFor={fieldId}>
        <span>
          {label}
          {unit ? (
            <span className="ml-1 text-xs font-normal text-muted-foreground">
              ({unit})
            </span>
          ) : null}
        </span>
        <input
          id={fieldId}
          aria-label={label}
          className="input-field"
          type={type}
          inputMode={inputMode}
          min={min}
          step={step}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          placeholder={placeholder ?? resolved?.typical ?? ""}
          aria-describedby={resolved ? `helper-${resolved.key}` : undefined}
        />
      </label>
      <FieldHelper
        guidance={guidance}
        currentValue={value}
        onUseTypical={onChange}
      />
    </div>
  );
}

/**
 * The concrete mix, asked the way a drawing asks it.
 *
 * A specification says 1:2:4. It does not say "cement parts 1, sand parts 2,
 * aggregate parts 4", and making a visitor translate that into three boxes is
 * the exact moment the concrete page used to lose them. The ratio is offered as
 * a choice with its use explained, and the three parts are still editable for
 * anyone with a non-standard specification.
 */
export function MixRatioField({
  cement,
  sand,
  aggregate,
  onChangeParts,
  id,
}: {
  cement: string;
  sand: string;
  aggregate: string;
  onChangeParts: (parts: {
    cement: string;
    sand: string;
    aggregate: string;
  }) => void;
  id?: string;
}) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const matched = mixPresetForParts(cement, sand, aggregate);
  const selected = matched?.key ?? "custom";
  const preset =
    matched ?? MIX_PRESETS.find((p) => p.key === DEFAULT_MIX_PRESET);

  return (
    <div className="grid gap-2 text-sm font-medium sm:col-span-2">
      <label className="grid gap-1" htmlFor={selectId}>
        <span>Concrete mix ratio</span>
        <select
          id={selectId}
          aria-label="Concrete mix ratio"
          className="input-field"
          value={selected}
          onChange={(event) => {
            const key = event.target.value;
            if (key === "custom") return;
            const next = MIX_PRESETS.find((p) => p.key === key);
            if (!next) return;
            onChangeParts({
              cement: next.parts[0],
              sand: next.parts[1],
              aggregate: next.parts[2],
            });
          }}
        >
          {MIX_PRESETS.map((p) => (
            <option key={p.key} value={p.key}>
              {p.ratio} — {p.use.split(":")[0]}
            </option>
          ))}
          <option value="custom">Custom mix (enter the parts)</option>
        </select>
      </label>

      <p className="text-xs font-normal text-muted-foreground">
        {preset
          ? `Cement : sand : aggregate = ${preset.ratio}. ${preset.use}`
          : "Enter the three parts from the specification, for example 1 : 2 : 4."}
      </p>

      <div className="grid gap-3 sm:grid-cols-3">
        <GuidedField
          label="Mix cement parts"
          value={cement}
          onChange={(value) =>
            onChangeParts({ cement: value, sand, aggregate })
          }
          guidance="mix-cement-parts"
          inputMode="decimal"
          type="number"
          min={0}
        />
        <GuidedField
          label="Mix sand parts"
          value={sand}
          onChange={(value) =>
            onChangeParts({ cement, sand: value, aggregate })
          }
          guidance="mix-sand-parts"
          inputMode="decimal"
          type="number"
          min={0}
        />
        <GuidedField
          label="Mix coarse aggregate parts"
          value={aggregate}
          onChange={(value) =>
            onChangeParts({ cement, sand, aggregate: value })
          }
          guidance="mix-coarse-aggregate-parts"
          inputMode="decimal"
          type="number"
          min={0}
        />
      </div>
    </div>
  );
}

export type { GuidanceKey };
