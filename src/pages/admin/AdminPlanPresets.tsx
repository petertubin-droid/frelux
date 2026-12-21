/**
 * Admin list of building plan presets ingested from drawings: drafts,
 * published and archived, with publish, unpublish and delete.
 */
import { useCallback, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Plus } from "lucide-react";

import { AdminCard, AdminHeader, StateMessage } from "@/components/admin/AdminUi";
import { findBuildingTypeProgramme } from "@/lib/measurement/building-type-catalogue";
import { PLAN_TIER_LABELS } from "@/lib/plans/plan-presets";
import {
  canPublish,
  draftFromRow,
  type PublishedPresetRow,
} from "@/lib/plans/published-presets";
import {
  deletePreset,
  listAllPresets,
  setPresetStatus,
} from "@/lib/plans/published-preset-store";

const STATUS_STYLE: Record<string, string> = {
  published: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
  draft: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
  archived: "border-border bg-muted text-muted-foreground",
};

export default function AdminPlanPresets() {
  const location = useLocation();
  const published = (location.state as { published?: string } | null)?.published;
  const [rows, setRows] = useState<PublishedPresetRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(() => {
    listAllPresets()
      .then(setRows)
      .catch((err: unknown) => {
        // Keep the table already on screen: a failed refresh after publish or
        // delete must not claim the library is empty ("No presets yet").
        setRows((current) => current ?? []);
        setError(err instanceof Error ? err.message : "Could not load presets.");
      });
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  const act = async (fn: () => Promise<void>) => {
    setError(null);
    try {
      await fn();
      reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "The change failed.");
    }
  };

  return (
    <div className="space-y-6">
      <AdminHeader
        title="Building plan presets"
        subtitle="Plans ingested from architectural drawings. Published plans appear on their building type page and in every calculator's plan picker without a redeploy."
        action={
          <Link
            to="/admin/presets/new"
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-semibold text-primary-foreground"
          >
            <Plus className="h-4 w-4" aria-hidden /> New preset
          </Link>
        }
      />
      {published && (
        <div role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm">
          “{published}” is published and live on the site.
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {rows === null ? (
        <StateMessage type="loading" title="Loading presets" message="Reading the plan library…" />
      ) : rows.length === 0 ? (
        <StateMessage
          type="empty"
          title="No presets yet"
          message="Upload a floor plan to create the first one."
          action={<Link to="/admin/presets/new" className="text-sm text-primary hover:underline">New preset</Link>}
        />
      ) : (
        <AdminCard>
          <table className="w-full text-sm" aria-label="Plan presets">
            <thead className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
              <tr>
                <th className="py-2 pr-3">Plan</th>
                <th className="pr-3">Building type</th>
                <th className="pr-3">Tier</th>
                <th className="pr-3">Floor area</th>
                <th className="pr-3">Status</th>
                <th className="text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border/60">
              {rows.map((row) => (
                <tr key={row.id}>
                  <td className="py-2 pr-3 font-medium">
                    <Link to={`/admin/presets/${row.id}`} className="hover:text-primary">{row.name}</Link>
                  </td>
                  <td className="pr-3">{findBuildingTypeProgramme(row.type_key)?.label ?? row.type_key}</td>
                  <td className="pr-3">{PLAN_TIER_LABELS[row.tier]} {row.variant_label}</td>
                  <td className="pr-3 tabular-nums">{Number(row.floor_area_m2)} m²</td>
                  <td className="pr-3">
                    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[11px] font-semibold uppercase ${STATUS_STYLE[row.status] ?? ""}`}>{row.status}</span>
                  </td>
                  <td className="space-x-3 text-right text-xs">
                    {row.status === "published" ? (
                      <>
                        <Link to={`/building-types/${row.type_key}#published-${row.slug}`} className="text-primary hover:underline">View</Link>
                        <button type="button" className="text-amber-700 hover:underline" onClick={() => act(() => setPresetStatus(row.id, "archived"))}>Unpublish</button>
                      </>
                    ) : (
                      <button
                        type="button"
                        className="text-emerald-700 hover:underline disabled:opacity-40"
                        disabled={!canPublish(draftFromRow(row))}
                        title={canPublish(draftFromRow(row)) ? undefined : "Open the plan and fix its errors first"}
                        onClick={() => act(() => setPresetStatus(row.id, "published"))}
                      >
                        Publish
                      </button>
                    )}
                    <button
                      type="button"
                      className="text-red-700 hover:underline"
                      onClick={() => {
                        if (window.confirm(`Delete “${row.name}”? This cannot be undone.`)) void act(() => deletePreset(row.id));
                      }}
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </AdminCard>
      )}
    </div>
  );
}
