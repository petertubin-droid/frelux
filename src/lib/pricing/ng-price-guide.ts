import { supabase } from "@/lib/supabase";
import {
  NG_PRICE_GUIDE_SLUGS,
  buildGuideRows,
} from "../../../scripts/lib/ng-material-prices.mjs";

export interface GuideRow {
  slug: string;
  name: string;
  unit: string;
  group: string;
  price: number;
  date: string;
  status: string;
}

/** Read the guide's materials and their active Nigerian prices from the price book. */
export async function fetchNgPriceGuide(): Promise<GuideRow[]> {
  const { data: materials, error: mErr } = await supabase
    .from("estimation_materials")
    .select("id, slug, name")
    .in("slug", [...NG_PRICE_GUIDE_SLUGS])
    .eq("is_active", true);
  if (mErr) throw mErr;
  const ids = (materials ?? []).map((m: { id: string }) => m.id);
  if (ids.length === 0) return [];
  const { data: prices, error: pErr } = await supabase
    .from("estimation_prices")
    .select("ref_id, price, currency, market, effective_date, is_active, price_type, verification_status, origin, price_source")
    .eq("market", "NG")
    .eq("is_active", true)
    .eq("price_type", "material")
    .in("ref_id", ids);
  if (pErr) throw pErr;
  return buildGuideRows(materials, prices) as GuideRow[];
}
