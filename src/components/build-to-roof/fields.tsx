// Form building blocks for the Build-to-Roof estimator.
import React, { useState, useEffect, useId } from "react";
import { CalculatorInput } from "@/components/estimation/CalculatorInput";
import {
  FormItem,
  FormLabel,
  FormControl,
  FormDescription,
  FormMessage,
} from "@/components/ui/shadcn/form";
import type { BuildToRoofInput } from "@/types/build-to-roof";
import { type GuidanceKey } from "@/components/calculators/InputHelper";

export function priceFieldProps(
  key: string,
  prices: BuildToRoofInput["prices"],
  update: (key: "prices", value: BuildToRoofInput["prices"]) => void,
  missing: string[],
  setMissing: (v: string[]) => void,
) {
  const isMissing = missing.includes(key);
  return {
    value: isMissing
      ? ""
      : ((prices as unknown as Record<string, number | undefined>)[key] ?? ""),
    placeholder: isMissing ? "Enter local price" : undefined,
    hint: isMissing
      ? "No verified price in your market - enter yours"
      : undefined,
    onChange: (v: string) => {
      const parsed = parseFloat(v) || 0;
      const next = {
        ...(prices as unknown as Record<string, number>),
        [key]: parsed,
      } as unknown as BuildToRoofInput["prices"];
      update("prices", next);
      if (parsed > 0 && isMissing) setMissing(missing.filter((k) => k !== key));
    },
  };
}

export function Field({
  id,
  label,
  value,
  onChange,
  type = "number",
  unit,
  placeholder,
  step,
  min,
  max,
  hint,
  error,
  required,
  className,
  help,
}: {
  id?: string;
  label: string;
  value: number | string;
  onChange: (v: string) => void;
  type?: "text" | "number" | "email" | "tel";
  unit?: string;
  placeholder?: string;
  step?: string | number;
  min?: string | number;
  max?: string | number;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  help?: GuidanceKey;
}) {
  // A number field keeps its own draft so an emptied box stays empty. The
  // page commits `parseFloat(v) || 0`, which would otherwise paint "0" back
  // and make the next number be typed behind a zero.
  const [draft, setDraft] = useState(() => String(value ?? ""));
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (!editing) setDraft(String(value ?? ""));
  }, [value, editing]);

  if (type === "number") {
    return (
      <CalculatorInput
        id={id}
        label={label}
        type={type}
        unit={unit}
        placeholder={placeholder}
        step={step}
        min={min}
        max={max}
        hint={
          editing && draft.trim() === "" && value !== "" && value !== undefined
            ? `Empty: the estimate still uses ${value}. Type a number to change it.`
            : hint
        }
        error={error}
        required={required}
        className={className}
        help={help}
        value={draft}
        onChange={(raw) => {
          setEditing(true);
          setDraft(raw);
          if (raw.trim() === "") return; // keep the last committed number
          onChange(raw);
        }}
        onBlur={() => {
          setEditing(false);
          if (draft.trim() === "") setDraft(String(value ?? ""));
        }}
      />
    );
  }

  return (
    <CalculatorInput
      id={id}
      label={label}
      value={value}
      onChange={onChange}
      type={type}
      unit={unit}
      help={help}
      placeholder={placeholder}
      step={step}
      min={min}
      max={max}
      hint={hint}
      error={error}
      required={required}
      className={className}
    />
  );
}

export function SelectField({
  id: customId,
  label,
  value,
  onChange,
  options,
  hint,
  error,
  required,
}: {
  id?: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { value: string; label: string }[];
  hint?: string;
  error?: string;
  required?: boolean;
}) {
  const reactId = useId();
  const selectId = customId || `select-${reactId}`;
  return (
    <FormItem>
      <FormLabel htmlFor={selectId} error={!!error} required={required}>
        {label}
      </FormLabel>
      <FormControl error={!!error}>
        <select
          id={selectId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={label}
          className="w-full rounded-xl border border-border bg-card px-3.5 py-2.5 sm:py-3 text-sm text-foreground focus:border-brand-purple focus:outline-none focus:ring-2 focus:ring-brand-purple/20 transition-all duration-200 hover:border-border cursor-pointer"
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      </FormControl>
      {hint && !error && <FormDescription>{hint}</FormDescription>}
      {error && <FormMessage>{error}</FormMessage>}
    </FormItem>
  );
}

export function SectionCard({
  title,
  icon: Icon,
  children,
  className = "",
}: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section
      data-btr-section={title}
      aria-label={title}
      className={`scroll-mt-24 rounded-2xl border border-border bg-card shadow-card p-4 sm:p-6 transition-shadow duration-300 hover:shadow-card-hover ${className}`}
    >
      <div className="flex items-center gap-2.5 mb-4 sm:mb-5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-primary/15 to-primary/5 ring-1 ring-brand-purple/10">
          <Icon className="w-4.5 h-4.5 text-brand-purple" />
        </div>
        <h3 className="font-semibold text-foreground text-base sm:text-lg">
          {title}
        </h3>
      </div>
      {children}
    </section>
  );
}

/**
 * "On this step" links for long phases. It reads the section cards the phase
 * actually rendered, so conditional sections only appear when they are shown.
 */
export function PhaseSectionNav({
  containerRef,
  phase,
}: {
  containerRef: React.RefObject<HTMLDivElement | null>;
  phase: number;
}) {
  const [sections, setSections] = useState<string[]>([]);
  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;
    const read = () =>
      setSections(
        Array.from(root.querySelectorAll<HTMLElement>("[data-btr-section]"))
          .map((el) => el.dataset.btrSection ?? "")
          .filter(Boolean),
      );
    read();
    if (typeof MutationObserver === "undefined") return;
    const obs = new MutationObserver(read);
    obs.observe(root, { childList: true, subtree: true });
    return () => obs.disconnect();
  }, [containerRef, phase]);

  if (sections.length < 3) return null;
  const jump = (title: string) => {
    const el = Array.from(
      containerRef.current?.querySelectorAll<HTMLElement>(
        "[data-btr-section]",
      ) ?? [],
    ).find((node) => node.dataset.btrSection === title);
    if (!el) return;
    const reduce =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView?.({
      behavior: reduce ? "auto" : "smooth",
      block: "start",
    });
    const heading = el.querySelector<HTMLElement>("h3");
    if (heading) {
      heading.setAttribute("tabindex", "-1");
      heading.focus({ preventScroll: true });
    }
  };
  return (
    <nav
      aria-label="Sections in this step"
      data-testid="btr-section-nav"
      className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-muted/40 p-2.5"
    >
      <span className="px-1 text-xs font-medium text-muted-foreground">
        On this step:
      </span>
      {sections.map((title) => (
        <button
          key={title}
          type="button"
          onClick={() => jump(title)}
          className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs font-medium text-foreground transition-colors hover:border-brand-purple/40 hover:bg-primary/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-purple/30"
        >
          {title}
        </button>
      ))}
    </nav>
  );
}
