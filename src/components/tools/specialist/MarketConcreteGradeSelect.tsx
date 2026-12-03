import { useMarket } from "@/lib/international/market-context";
import { getConcreteStandardForMarket } from "@/lib/engineering/structural-calculator";
import { useLanguage } from "@/lib/i18n";
import type { CustomFieldProps } from "./SpecialistToolPage";

/**
 * Concrete grade picker for the visitor's market: BS/Eurocode grades in most
 * markets, ACI/ASTM psi grades in the Americas and the Gulf, IS 456 M-grades
 * in India. Blank keeps the market's default grade.
 */
export function MarketConcreteGradeSelect({
  id,
  label,
  value,
  onChange,
}: CustomFieldProps) {
  const { t } = useLanguage();
  const { marketCode } = useMarket();
  const standard = getConcreteStandardForMarket(marketCode || "NG");
  const known = standard.grades.some((g) => g.id === value);
  return (
    <label htmlFor={id} className="block">
      <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        {label}
      </span>
      <select
        id={id}
        className="mt-1 h-11 w-full rounded-lg border border-border/60 bg-background px-3 text-sm text-foreground outline-none focus:ring-2 focus:ring-ring"
        value={known ? value : ""}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">
          {t("Market default")} ({standard.defaultGrade})
        </option>
        {standard.grades.map((g) => (
          <option key={g.id} value={g.id}>
            {g.label}
          </option>
        ))}
      </select>
      <span className="mt-1 block text-xs text-muted-foreground">
        {standard.name}
      </span>
    </label>
  );
}
