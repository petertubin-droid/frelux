import { useEffect, useMemo, useState } from "react";
import { AlertCircle, CheckCircle2, Save, Sparkles } from "lucide-react";
import { supabase } from "@/lib/supabase";
import Logo from "@/components/brand/Logo";
import SeasonalParticles from "@/components/seasonal/SeasonalParticles";
import BottomNavSeasonal from "@/components/seasonal/BottomNavSeasonal";
import {
  ACCESSORIES,
  ACCESSORY_LABELS,
  ANIMATIONS,
  ANIMATION_LABELS,
  DENSITIES,
  GREETING_MAX_LENGTH,
  PARTICLES,
  PARTICLE_LABELS,
  SPEEDS,
  THEMES,
  THEME_LABELS,
  WORDMARKS,
  WORDMARK_LABELS,
  applySeasonalPreset,
  isSeasonActive,
  isSnowySeason,
  isValidMonthDay,
  normalizeSeasonalDecor,
  particleCountFor,
  sanitizeGreeting,
  type SeasonalDecorConfig,
  type SeasonalTheme,
} from "@/lib/seasonal/seasonal-decor";
import { setSeasonalDecorConfig } from "@/lib/seasonal/seasonal-store";
import {
  AdminButton,
  AdminCard,
  AdminField,
  AdminHeader,
  AdminInput,
  AdminSelect,
  StateMessage,
  Toggle,
} from "@/components/admin/AdminUi";

const TITLE = "Seasonal Decorations";
const SUBTITLE =
  "Decorate the FRELUX name for Christmas and other seasons, add snow or confetti, and choose animations.";

/** Postgres/PostgREST answer for a column the database does not have yet. */
function isMissingColumn(message: string | undefined) {
  return /seasonal_decor|PGRST204|42703|column .* does not exist/i.test(
    message ?? "",
  );
}

const SECTION =
  "mb-4 text-sm font-bold uppercase tracking-widest text-muted-foreground";

export default function AdminSeasonalDecor() {
  const [rowId, setRowId] = useState<string | null>(null);
  const [draft, setDraft] = useState<SeasonalDecorConfig>(
    normalizeSeasonalDecor(null),
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [columnMissing, setColumnMissing] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      const { data, error } = await supabase
        .from("site_settings")
        .select("id, seasonal_decor")
        .limit(1)
        .maybeSingle();
      if (!alive) return;
      if (error) {
        if (isMissingColumn(error.message)) setColumnMissing(true);
        else setLoadError(error.message);
      } else if (!data) {
        setLoadError("No site settings row found.");
      } else {
        const row = data as { id: string; seasonal_decor?: unknown };
        setRowId(row.id);
        setDraft(normalizeSeasonalDecor(row.seasonal_decor));
      }
      setLoading(false);
    })();
    return () => {
      alive = false;
    };
  }, []);

  function update(patch: Partial<SeasonalDecorConfig>) {
    setDraft((d) => ({ ...d, ...patch }));
    setDirty(true);
    setSavedAt(null);
  }

  const scheduleErrors = {
    start:
      draft.schedule.mode === "dates" && !isValidMonthDay(draft.schedule.start)
        ? "Use MM-DD, for example 12-01."
        : undefined,
    end:
      draft.schedule.mode === "dates" && !isValidMonthDay(draft.schedule.end)
        ? "Use MM-DD, for example 01-06."
        : undefined,
  };
  const valid = !scheduleErrors.start && !scheduleErrors.end;
  const liveNow = isSeasonActive(draft);
  const previewConfig = useMemo(() => ({ ...draft, enabled: true }), [draft]);

  async function onSave() {
    if (!rowId || !valid) return;
    const payload = normalizeSeasonalDecor({
      ...draft,
      greeting: sanitizeGreeting(draft.greeting),
    });
    setSaving(true);
    setSaveError(null);
    const { error } = await supabase
      .from("site_settings")
      .update({ seasonal_decor: payload })
      .eq("id", rowId);
    setSaving(false);
    if (error) {
      setSaveError(
        isMissingColumn(error.message)
          ? "The database has not been updated for seasonal decorations yet. Apply the latest migrations, then save again."
          : error.message,
      );
      return;
    }
    setDraft(payload);
    setSeasonalDecorConfig(payload);
    setDirty(false);
    setSavedAt(Date.now());
  }

  if (loading)
    return (
      <>
        <AdminHeader title={TITLE} subtitle={SUBTITLE} />
        <StateMessage
          type="loading"
          title="Loading…"
          message="Fetching seasonal settings."
        />
      </>
    );
  if (loadError)
    return (
      <>
        <AdminHeader title={TITLE} subtitle={SUBTITLE} />
        <StateMessage
          type="error"
          title="Couldn't load settings"
          message={loadError}
        />
      </>
    );

  const previewCount = particleCountFor(draft.density, draft.scope, {
    smallScreen: false,
    saveData: false,
  });

  return (
    <>
      <AdminHeader
        title={TITLE}
        subtitle={SUBTITLE}
        action={
          <AdminButton
            onClick={onSave}
            disabled={saving || !valid || !rowId || columnMissing}
            loading={saving}
          >
            <Save aria-hidden="true" className="h-4 w-4" />
            {saving ? "Saving…" : "Save changes"}
          </AdminButton>
        }
      />

      {columnMissing && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-orange-200 bg-orange-50 p-3 text-sm text-orange-800"
        >
          <AlertCircle aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
          The database has not been updated for seasonal decorations yet. Apply
          the latest migrations to save these settings.
        </div>
      )}
      {savedAt && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-700"
        >
          <CheckCircle2 aria-hidden="true" className="h-4 w-4" /> Seasonal
          decorations saved. Visitors see the change on their next page load.
        </div>
      )}
      {saveError && (
        <div
          role="alert"
          className="mb-4 flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >
          <AlertCircle aria-hidden="true" className="h-4 w-4" /> {saveError}
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="space-y-6">
          <AdminCard>
            <h2 className={SECTION}>Status</h2>
            <div className="flex items-center gap-3">
              <Toggle
                srLabel="Seasonal decorations enabled"
                checked={draft.enabled}
                onChange={(v) => update({ enabled: v })}
              />
              <div>
                <p className="text-sm font-semibold">Seasonal decorations on</p>
                <p
                  className="text-xs text-muted-foreground"
                  data-testid="season-status"
                >
                  {!draft.enabled
                    ? "Off. The site shows the normal FRELUX brand."
                    : liveNow
                      ? "Showing to visitors now."
                      : "Scheduled. Hidden until the start date."}
                </p>
              </div>
            </div>
          </AdminCard>

          <AdminCard>
            <h2 className={SECTION}>Season</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField
                label="Theme"
                hint="Choosing a theme fills in a matching look you can still change."
              >
                <AdminSelect
                  value={draft.theme}
                  onChange={(e) => {
                    setDraft((d) => ({
                      ...applySeasonalPreset(
                        d,
                        e.target.value as SeasonalTheme,
                      ),
                      enabled: d.enabled,
                      allowVisitorDismiss: d.allowVisitorDismiss,
                    }));
                    setDirty(true);
                    setSavedAt(null);
                  }}
                >
                  {THEMES.map((t) => (
                    <option key={t} value={t}>
                      {THEME_LABELS[t]}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
              <AdminField label="When to show">
                <AdminSelect
                  value={draft.schedule.mode}
                  onChange={(e) =>
                    update({
                      schedule: {
                        ...draft.schedule,
                        mode: e.target.value as "always" | "dates",
                      },
                    })
                  }
                >
                  <option value="dates">Between dates, every year</option>
                  <option value="always">Whenever switched on</option>
                </AdminSelect>
              </AdminField>
              {draft.schedule.mode === "dates" && (
                <>
                  <AdminField
                    label="Start (MM-DD)"
                    error={scheduleErrors.start}
                  >
                    <AdminInput
                      value={draft.schedule.start}
                      inputMode="numeric"
                      placeholder="12-01"
                      maxLength={5}
                      aria-invalid={Boolean(scheduleErrors.start)}
                      onChange={(e) =>
                        update({
                          schedule: {
                            ...draft.schedule,
                            start: e.target.value.trim(),
                          },
                        })
                      }
                    />
                  </AdminField>
                  <AdminField
                    label="End (MM-DD)"
                    hint="Can be in the new year, e.g. 12-01 to 01-06."
                    error={scheduleErrors.end}
                  >
                    <AdminInput
                      value={draft.schedule.end}
                      inputMode="numeric"
                      placeholder="01-06"
                      maxLength={5}
                      aria-invalid={Boolean(scheduleErrors.end)}
                      onChange={(e) =>
                        update({
                          schedule: {
                            ...draft.schedule,
                            end: e.target.value.trim(),
                          },
                        })
                      }
                    />
                  </AdminField>
                </>
              )}
            </div>
          </AdminCard>

          <AdminCard>
            <h2 className={SECTION}>FRELUX name decoration</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField label="Logo accessory">
                <AdminSelect
                  value={draft.accessory}
                  onChange={(e) =>
                    update({
                      accessory: e.target
                        .value as SeasonalDecorConfig["accessory"],
                    })
                  }
                >
                  {ACCESSORIES.map((a) => (
                    <option key={a} value={a}>
                      {ACCESSORY_LABELS[a]}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
              <AdminField label="Name style">
                <AdminSelect
                  value={draft.wordmark}
                  onChange={(e) =>
                    update({
                      wordmark: e.target
                        .value as SeasonalDecorConfig["wordmark"],
                    })
                  }
                >
                  {WORDMARKS.map((w) => (
                    <option key={w} value={w}>
                      {WORDMARK_LABELS[w]}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
              <AdminField
                label="Greeting under the name"
                hint={`Optional, up to ${GREETING_MAX_LENGTH} characters. Replaces the tagline while the season runs.`}
              >
                <AdminInput
                  value={draft.greeting}
                  maxLength={GREETING_MAX_LENGTH}
                  placeholder="Merry Christmas"
                  onChange={(e) => update({ greeting: e.target.value })}
                />
              </AdminField>
            </div>
          </AdminCard>

          <AdminCard>
            <h2 className={SECTION}>Animation</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField label="Animation">
                <AdminSelect
                  value={draft.animation}
                  onChange={(e) =>
                    update({
                      animation: e.target
                        .value as SeasonalDecorConfig["animation"],
                    })
                  }
                >
                  {ANIMATIONS.map((a) => (
                    <option key={a} value={a}>
                      {ANIMATION_LABELS[a]}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
              <AdminField label="Speed">
                <AdminSelect
                  value={draft.speed}
                  onChange={(e) =>
                    update({
                      speed: e.target.value as SeasonalDecorConfig["speed"],
                    })
                  }
                >
                  {SPEEDS.map((s) => (
                    <option key={s} value={s}>
                      {s[0].toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
            </div>
          </AdminCard>

          <AdminCard>
            <h2 className={SECTION}>Snow & effects</h2>
            <div className="grid gap-4 sm:grid-cols-2">
              <AdminField label="Effect">
                <AdminSelect
                  value={draft.particles}
                  onChange={(e) =>
                    update({
                      particles: e.target
                        .value as SeasonalDecorConfig["particles"],
                    })
                  }
                >
                  {PARTICLES.map((p) => (
                    <option key={p} value={p}>
                      {PARTICLE_LABELS[p]}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
              <AdminField label="Amount">
                <AdminSelect
                  value={draft.density}
                  disabled={draft.particles === "none"}
                  onChange={(e) =>
                    update({
                      density: e.target.value as SeasonalDecorConfig["density"],
                    })
                  }
                >
                  {DENSITIES.map((d) => (
                    <option key={d} value={d}>
                      {d[0].toUpperCase() + d.slice(1)}
                    </option>
                  ))}
                </AdminSelect>
              </AdminField>
              <AdminField
                label="Where it falls"
                hint="Header only keeps calculators and forms clear."
              >
                <AdminSelect
                  value={draft.scope}
                  disabled={draft.particles === "none"}
                  onChange={(e) =>
                    update({
                      scope: e.target.value as SeasonalDecorConfig["scope"],
                    })
                  }
                >
                  <option value="header">Header only (calmest)</option>
                  <option value="page">Whole page</option>
                </AdminSelect>
              </AdminField>
            </div>
          </AdminCard>

          <AdminCard>
            <h2 className={SECTION}>Bottom navigation bar</h2>
            <div className="flex items-center gap-3">
              <Toggle
                srLabel="Decorate the bottom navigation bar"
                checked={draft.bottomNavDecor}
                onChange={(v) => update({ bottomNavDecor: v })}
              />
              <p className="text-sm">
                Decorate the bottom navigation bar on phones
              </p>
            </div>
            <p
              className="mt-3 text-xs text-muted-foreground"
              data-testid="nav-decor-summary"
            >
              {!draft.bottomNavDecor
                ? "Off. The bottom bar stays plain."
                : [
                    draft.accessory !== "none"
                      ? `${ACCESSORY_LABELS[draft.accessory]} on the corner`
                      : null,
                    isSnowySeason(draft)
                      ? "a snow heap along the top edge"
                      : null,
                  ]
                    .filter(Boolean)
                    .join(", ")
                    .replace(/^./, (c) => c.toUpperCase()) ||
                  "Nothing to show: choose a logo accessory, or Snowfall for a snow heap."}
            </p>
          </AdminCard>

          <AdminCard>
            <h2 className={SECTION}>Visitor comfort</h2>
            <div className="flex items-center gap-3">
              <Toggle
                srLabel="Let visitors turn decorations off"
                checked={draft.allowVisitorDismiss}
                onChange={(v) => update({ allowVisitorDismiss: v })}
              />
              <p className="text-sm">
                Let visitors turn decorations off (link in the footer)
              </p>
            </div>
            <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-muted-foreground">
              <li>
                Visitors whose device asks for reduced motion never see
                animation or falling effects.
              </li>
              <li>
                Effects are lighter on phones and data-saver connections, and
                capped at 80 particles.
              </li>
              <li>
                Effects never block clicks, forms or dialogs, and pause in
                background tabs.
              </li>
            </ul>
          </AdminCard>
        </div>

        <div className="xl:sticky xl:top-4 xl:self-start">
          <AdminCard>
            <h2 className={SECTION}>
              <Sparkles aria-hidden="true" className="mr-1 inline h-4 w-4" />
              Live preview
            </h2>
            <div className="space-y-3" data-testid="seasonal-preview">
              <div className="relative overflow-hidden rounded-lg border border-border bg-white px-6 pb-6 pt-10">
                <SeasonalParticles
                  kind={draft.particles}
                  count={previewCount}
                  speed={draft.speed}
                  scope={draft.scope}
                  contained
                />
                <Logo seasonalPreview={previewConfig} size="lg" />
              </div>
              <div className="dark relative overflow-hidden rounded-lg border border-white/10 bg-slate-900 px-6 pb-6 pt-10">
                <SeasonalParticles
                  kind={draft.particles}
                  count={previewCount}
                  speed={draft.speed}
                  scope={draft.scope}
                  contained
                />
                <Logo seasonalPreview={previewConfig} size="lg" light />
              </div>
              <div
                className="relative rounded-lg border border-border bg-slate-100 px-4 pb-4 pt-8"
                data-testid="nav-preview"
              >
                <div className="nav-glass-card relative mx-auto flex h-12 max-w-[320px] items-center justify-around rounded-[26px] bg-white text-[10px] font-semibold text-muted-foreground">
                  <BottomNavSeasonal preview={previewConfig} />
                  <span>Home</span>
                  <span>Tools</span>
                  <span>Market</span>
                  <span>Projects</span>
                  <span>Rewards</span>
                </div>
              </div>
              <p className="text-xs text-muted-foreground">
                {dirty ? "Unsaved changes." : "Matches what is saved."} The
                preview ignores the dates so you can see the look any time.
              </p>
            </div>
          </AdminCard>
        </div>
      </div>
    </>
  );
}
