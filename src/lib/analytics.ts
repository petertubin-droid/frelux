// Tracking abstraction. Real providers (Meta Pixel, GA) are loaded only when
// configured IDs are present in siteConfig. Events are also logged to the
// Supabase analytics_events table for FRELUX dashboard.

import { siteConfig } from "@/config/site";
import { isSupabaseConfigured, getSupabase } from "@/lib/supabase-lazy";
declare global {
  interface Window {
    fbq?: (
      action: string,
      event: string,
      params?: Record<string, unknown>,
    ) => void;
    gtag?: (
      action: string,
      event: string,
      params?: Record<string, unknown>,
    ) => void;
  }
}

export type TrackEvent =
  | "construction_tool_opened"
  | "construction_tools_searched"
  | "construction_tools_section_changed"
  | "construction_tools_domain_changed"
  | "construction_tools_audience_changed"
  | "calculator_started"
  | "calculator_completed"
  | "cost_estimator_started"
  | "cost_estimate_completed"
  | "screeding_calculator_opened"
  | "screeding_calculation_completed"
  | "screeding_estimator_opened"
  | "screeding_estimate_generated"
  | "screeding_material_selected"
  | "screeding_navigate_to_paint_calculator"
  | "color_gallery_viewed"
  | "color_library_viewed"
  | "color_page_viewed"
  | "ai_assistant_opened"
  | "text_consultation_submitted"
  | "image_analysis_started"
  | "image_upload_started"
  | "image_upload_invalid"
  | "ai_recommendation_generated"
  | "ai_request_failed"
  | "web_vital"
  | "ai_usage_limit_reached"
  | "rewarded_access_requested"
  | "rewarded_access_verified"
  | "color_recommendation_clicked"
  | "contact_form_submitted"
  | "partnership_inquiry_submitted"
  | "whatsapp_clicked"
  | "pop_ceiling_calculated"
  | "wall_finish_estimated"
  | "wall_finish_opened"
  | "pop_ceiling_estimate_generated"
  | "tile_calculated"
  | "tile_estimate_generated"
  | "ai_learn_asked"
  | "screeding_mix_estimate_generated"
  | "screeding_system_estimate_generated"
  | "rewarded_ad_watched"
  | "advanced_calculator_opened"
  | "advanced_estimate_saved"
  | "finish_estimator_opened"
  | "finish_estimate_completed"
  | "paint_matcher_upload"
  | "paint_matcher_result"
  | "painting_estimator_calculated"
  | "tyrolene_estimator_calculated"
  | "mineral_stone_calculated"
  | "stucco_calculated"
  | "maintenance_planned"
  | "boq_generated"
  | "boq_bank_export"
  | "boq_revision_restored"
  | "regional_cost_adjusted"
  | "price_forecast_generated"
  | "carbon_estimated"
  | "cash_flow_scheduled"
  | "labour_estimated"
  | "margin_calculated"
  | "defect_diagnosed"
  | "estimate_refreshed"
  | "warranty_certificate_issued"
  | "heat_compared"
  | "circular_reuse_planned"
  | "credit_score_checked"
  | "solar_pv_estimated"
  | "bim_ifc_imported"
  | "conversational_estimate_run"
  | "conversational_route_click"
  | "field_capture_queued"
  | "field_sync_run"
  | "count_vision_run"
  | "start_building_clicked"
  | "build_to_roof_clicked"
  | "painting_category_clicked"
  | "screeding_category_clicked"
  | "pop_category_clicked"
  | "tiles_category_clicked"
  | "exterior_finishing_clicked"
  | "colour_design_clicked"
  | "calculator_tab_change"
  | "cross_promo_click"
  | "jobsite_log_created"
  | "jobsite_reconciliation_exported"
  | "price_alert_created"
  | "price_alert_triggered"
  | "subcontractor_claim_created"
  | "subcontractor_claim_certified"
  | "change_order_logged"
  | "wallpaper_calculated"
  | "retention_calculated";

export function track(
  event: TrackEvent,
  params?: Record<string, unknown>,
): void {
  // Meta Pixel
  if (siteConfig.metaPixel.pixelId && typeof window !== "undefined") {
    if (typeof window.fbq === "function") {
      window.fbq("trackCustom", event, params);
    }
  }

  // GA4 / Google Tag Manager
  if (typeof window !== "undefined" && typeof window.gtag === "function") {
    window.gtag("event", event, params);
  }

  // Log to Supabase for FRELUX analytics dashboard (fire-and-forget).
  if (isSupabaseConfigured) {
    getSupabase()
      .then((supabase) =>
        supabase.from("analytics_events").insert({
          event,
          params: params ?? null,
          page_path:
            typeof window !== "undefined" ? window.location.pathname : null,
        }),
      )
      .catch(() => {});
  }

  // Always log in dev for visibility; safe no-op in production when unconfigured.
  if (import.meta.env.DEV) {
    if (import.meta.env.DEV) console.debug("[track]", event, params ?? {});
  }
}

// Builds a WhatsApp click-to-chat URL in international format.
