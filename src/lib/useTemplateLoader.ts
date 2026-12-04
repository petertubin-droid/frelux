import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { isSupabaseConfigured, getSupabase } from "./supabase-lazy";
import { FALLBACK_TEMPLATES } from "./template-data";
import { useMarket } from "@/lib/international/market-context";
import { convertTemplateInputForMarket } from "@/lib/templates-global";
import {
  readStoredSchedule,
  scheduleToTemplateInput,
  scheduleTotals,
} from "@/lib/templates/room-schedule";
import type { DbCalculatorTemplate } from "@/types/database";

/**
 * Overlay the visitor's own room schedule on a template's stored input.
 *
 * The templates ship one example room. The shared editor writes the visitor's
 * rooms against the template id, and this is where those measurements reach the
 * calculator: the patch replaces the fields the engine reads, and the market
 * conversion then runs over the result so the units are still the visitor's.
 * A calculator whose input shape is unknown returns an empty patch and is left
 * exactly as stored.
 */
function withRoomSchedule(
  template: DbCalculatorTemplate,
): DbCalculatorTemplate {
  const stored = readStoredSchedule(template.id);
  if (!stored) return template;
  const patch = scheduleToTemplateInput(
    template.calculator_type,
    scheduleTotals(stored),
  );
  if (Object.keys(patch).length === 0) return template;
  return {
    ...template,
    input_data: {
      ...(template.input_data ?? {}),
      ...patch,
    } as DbCalculatorTemplate["input_data"],
  };
}

/**
 * Reads ?template=<id> from the URL and loads the matching template.
 * Works for both public and private templates (RLS controls access)
 * and for the static fallback templates when Supabase is not
 * configured (static/offline mode).
 *
 * The returned template's input_data is converted to the visitor's
 * market room unit (feet for imperial markets, meters for metric
 * markets), so the calculator opens pre-filled with familiar units.
 */
export function useTemplateLoader() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { market } = useMarket();
  const [templateData, setTemplateData] = useState<DbCalculatorTemplate | null>(
    null,
  );
  const [loading, setLoading] = useState(false);
  // The template as stored, before the schedule overlay and unit conversion, so
  // a market change re-derives from the source instead of converting twice.
  const [rawTemplate, setRawTemplate] = useState<DbCalculatorTemplate | null>(
    null,
  );

  useEffect(() => {
    const templateId = searchParams.get("template");
    if (!templateId) return;

    setLoading(true);
    (async () => {
      let data: DbCalculatorTemplate | null = null;

      if (isSupabaseConfigured) {
        const supabase = await getSupabase();
        const { data: row, error } = await supabase
          .from("calculator_templates")
          .select("*")
          .eq("id", templateId)
          .single();
        if (!error && row) data = row as DbCalculatorTemplate;
      } else {
        // Static mode: resolve from the curated fallback catalog.
        data = FALLBACK_TEMPLATES.find((t) => t.id === templateId) ?? null;
      }

      if (data) setRawTemplate(data);
      setTemplateData((prev) => {
        // Re-convert the same template when the market changes.
        const source = data ?? rawTemplate ?? prev;
        if (!source) return null;
        const scheduled = withRoomSchedule(source);
        return {
          ...scheduled,
          input_data: convertTemplateInputForMarket(scheduled, market),
        };
      });
      setLoading(false);

      // Clean the URL so a refresh doesn't re-trigger the load
      searchParams.delete("template");
      setSearchParams(searchParams, { replace: true });
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, setSearchParams, market.marketCode]);

  // Keep the converted input in sync when the market changes while a
  // template is already loaded (the calculator re-applies input_data
  // on change).
  useEffect(() => {
    setTemplateData((prev) => {
      const source = rawTemplate ?? prev;
      if (!source) return prev;
      const scheduled = withRoomSchedule(source);
      return {
        ...scheduled,
        input_data: convertTemplateInputForMarket(scheduled, market),
      };
    });
  }, [market, rawTemplate]);

  return { templateData, loading };
}
