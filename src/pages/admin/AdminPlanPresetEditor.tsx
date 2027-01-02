/**
 * Admin plan ingestion: upload a drawing, extract, verify, publish.
 *
 * Left: the uploaded drawing. Right: the room and opening schedule the vision
 * extraction read, every number editable. Below: the plan as the engines see
 * it, with its floor area, wall runs and live price in the admin's market. A
 * plan publishes only when no error remains, and a room the drawing did not
 * size is an error until the admin types it: nothing is guessed.
 */
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Plus, Save, ScanLine, Send, Trash2, Upload } from "lucide-react";

import {
  AdminButton,
  AdminCard,
  AdminField,
  AdminHeader,
  AdminInput,
  AdminSelect,
  AdminTextarea,
  StateMessage,
} from "@/components/admin/AdminUi";
import { useMarket } from "@/lib/international/market-context";
import { useAuthSafe } from "@/lib/auth";
import { formatByCode } from "@/lib/international/currency-format";
import { SPACE_TYPE_LABELS, type SpaceType } from "@/lib/measurement/types";
import { PRESET_MAX_ROOM_M, judgeLongSpan } from "@/lib/plans/preset-document";
import {
  PLAN_ROOF_LABELS,
  PLAN_TIER_LABELS,
  PLAN_TIERS,
  type PlanRoofStyle,
  type PlanTier,
} from "@/lib/plans/plan-presets";
import { planPrice } from "@/lib/plans/plan-pricing";
import { planSvg } from "@/lib/plans/plan-svg";
import {
  canPublish,
  draftFromExtraction,
  draftFromRow,
  emptyDraft,
  emptyOpening,
  emptyRoom,
  isLongSpanConfirmed,
  planFromDraft,
  publishableTypes,
  validateDraft,
  type DraftOpening,
  type DraftRoom,
  type PresetDraft,
} from "@/lib/plans/published-presets";
import {
  checkPlanFile,
  getPreset,
  savePreset,
  uploadPlanImage,
} from "@/lib/plans/published-preset-store";
import { requestPlanExtraction } from "@/lib/plan-vision/extraction";

const SPACE_TYPES = Object.keys(SPACE_TYPE_LABELS) as SpaceType[];
const ROOF_STYLES = Object.keys(PLAN_ROOF_LABELS) as PlanRoofStyle[];

const cell =
  "h-9 w-full rounded-md border border-border/70 bg-card px-2 text-sm text-foreground focus:border-primary focus:outline-none";

function numberOrNull(raw: string): number | null {
  if (raw.trim() === "") return null;
  const value = Number(raw);
  return Number.isFinite(value) ? value : null;
}

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error ?? new Error("Could not read the file."));
    reader.readAsDataURL(file);
  });
}

/**
 * The extraction function reads PNG, JPEG, WebP and PDF. An SVG drawing is
 * rasterised in the browser to a PNG first; the stored drawing stays the SVG.
 */
async function extractionDataUrl(file: File): Promise<string> {
  const dataUrl = await readAsDataUrl(file);
  if (file.type !== "image/svg+xml") return dataUrl;
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      const scale = Math.min(4, 4000 / Math.max(image.naturalWidth || 1, image.naturalHeight || 1));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round((image.naturalWidth || 1000) * scale));
      canvas.height = Math.max(1, Math.round((image.naturalHeight || 1000) * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        reject(new Error("This browser cannot convert the SVG. Upload a PNG or PDF of the drawing."));
        return;
      }
      context.fillStyle = "#ffffff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      resolve(canvas.toDataURL("image/png"));
    };
    image.onerror = () => reject(new Error("The SVG could not be read. Upload a PNG or PDF of the drawing."));
    image.src = dataUrl;
  });
}

export default function AdminPlanPresetEditor() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { marketCode } = useMarket();
  const auth = useAuthSafe();
  const types = useMemo(() => publishableTypes(), []);

  const [draft, setDraft] = useState<PresetDraft>(emptyDraft);
  const [slug, setSlug] = useState<string | undefined>(undefined);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [extraction, setExtraction] = useState<unknown>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [busy, setBusy] = useState<"" | "load" | "extract" | "save" | "publish">(id ? "load" : "");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let alive = true;
    getPreset(id)
      .then((row) => {
        if (!alive) return;
        if (!row) {
          setError("That plan no longer exists.");
          return;
        }
        setDraft(draftFromRow(row));
        setSlug(row.slug);
        setPreviewUrl(row.source_image_url);
      })
      .catch((err: unknown) => alive && setError(err instanceof Error ? err.message : "Could not load the plan."))
      .finally(() => alive && setBusy(""));
    return () => {
      alive = false;
    };
  }, [id]);

  useEffect(() => {
    if (!file) return;
    if (typeof URL === "undefined" || typeof URL.createObjectURL !== "function") return;
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL?.(url);
  }, [file]);

  const issues = useMemo(() => validateDraft(draft), [draft]);
  const errors = issues.filter((issue) => issue.level === "error");
  // Compact rooms with a side over 30 m: refused as a slipped decimal unless
  // the admin confirms the size here.
  const longSpanRooms = useMemo(
    () =>
      draft.rooms.flatMap((room, index) => {
        const sides = [room.lengthM, room.widthM].filter(
          (side): side is number => typeof side === "number" && Number.isFinite(side),
        );
        const verdict = judgeLongSpan(room, sides);
        return verdict.kind === "slipped-decimal" && verdict.sideM <= PRESET_MAX_ROOM_M
          ? [{ room, index, sideM: verdict.sideM }]
          : [];
      }),
    [draft.rooms],
  );
  const plan = useMemo(() => {
    try {
      return planFromDraft(draft, marketCode);
    } catch {
      return null;
    }
  }, [draft, marketCode]);
  const price = useMemo(() => (plan ? planPrice(plan, marketCode, { fresh: true }) : null), [plan, marketCode]);
  const externalWall = plan?.walls.find((wall) => wall.kind === "external")?.lengthM ?? 0;
  const internalWall = plan?.walls.find((wall) => wall.kind === "internal")?.lengthM ?? 0;

  const patch = (change: Partial<PresetDraft>) => setDraft((current) => ({ ...current, ...change }));
  const patchRoom = (roomId: string, change: Partial<DraftRoom>) =>
    setDraft((current) => ({
      ...current,
      rooms: current.rooms.map((room) => (room.id === roomId ? { ...room, ...change } : room)),
    }));
  const patchOpening = (openingId: string, change: Partial<DraftOpening>) =>
    setDraft((current) => ({
      ...current,
      openings: current.openings.map((opening) => (opening.id === openingId ? { ...opening, ...change } : opening)),
    }));

  const onFile = (next: File | null) => {
    setError(null);
    if (!next) return;
    const problem = checkPlanFile(next);
    if (problem) {
      setError(problem);
      return;
    }
    setFile(next);
    // A new drawing replaces the stored one at save time.
    patch({ sourceImagePath: null, sourceImageUrl: null });
  };

  const extract = async () => {
    if (!file) {
      setError("Upload a drawing first.");
      return;
    }
    setBusy("extract");
    setError(null);
    setNotice(null);
    try {
      const dataUrl = await extractionDataUrl(file);
      const result = await requestPlanExtraction({
        documentKind: file.type === "application/pdf" ? "architectural_pdf" : "floor_plan",
        documentDataUrl: dataUrl,
        documentId: `admin-preset-${file.name}-${file.size}`,
        regionContext: marketCode,
      });
      const { draft: read, warnings: found } = draftFromExtraction(result, {
        name: draft.name,
        summary: draft.summary,
        typeKey: draft.typeKey,
        tier: draft.tier,
        variantLabel: draft.variantLabel,
        ceilingHeightM: draft.ceilingHeightM,
        sourceImagePath: draft.sourceImagePath,
        sourceImageUrl: draft.sourceImageUrl,
      });
      setDraft(read);
      setExtraction(result);
      setWarnings(found);
      setNotice(
        read.rooms.length
          ? `Read ${read.rooms.length} rooms and ${read.openings.length} opening types. Check every number against the drawing before publishing.`
          : "No rooms could be read from this drawing. Add them by hand.",
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "The extraction failed. Add the rooms by hand.");
    } finally {
      setBusy("");
    }
  };

  const save = async (status: "draft" | "published") => {
    if (status === "published" && !canPublish(draft)) {
      setError("Fix the errors listed before publishing.");
      return;
    }
    setBusy(status === "published" ? "publish" : "save");
    setError(null);
    try {
      let next = draft;
      if (file && !draft.sourceImageUrl) {
        const uploaded = await uploadPlanImage(file);
        next = { ...draft, sourceImagePath: uploaded.path, sourceImageUrl: uploaded.url };
        setDraft(next);
      }
      const row = await savePreset(next, status, {
        id: id ?? null,
        slug,
        extraction,
        createdBy: auth?.user?.id ?? null,
      });
      setSlug(row.slug);
      if (status === "published") {
        navigate("/admin/presets", { state: { published: row.name } });
      } else {
        setNotice("Draft saved.");
        if (!id) navigate(`/admin/presets/${row.id}`, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the plan.");
    } finally {
      setBusy("");
    }
  };

  if (busy === "load") return <StateMessage type="loading" title="Loading plan" message="Reading the saved preset…" />;

  return (
    <div className="space-y-6">
      <AdminHeader
        title={id ? "Edit building plan preset" : "New building plan preset"}
        subtitle="Upload a floor plan, let the AI read its rooms and openings, correct the numbers, then publish. The plan joins its building type on the site and every calculator's plan picker, priced live."
        action={
          <Link to="/admin/presets" className="text-sm text-primary hover:underline">
            All presets
          </Link>
        }
      />

      {error && (
        <div role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}
      {notice && (
        <div role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300">
          {notice}
        </div>
      )}

      <AdminCard>
        <h2 className="mb-4 text-base font-semibold">1. Drawing and details</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <span className="block text-[13px] font-semibold tracking-wide text-foreground">Floor plan drawing (PNG, JPEG, WebP, SVG or PDF, max 10 MB)</span>
            <label className="mt-1.5 flex h-11 cursor-pointer items-center gap-2 rounded-lg border border-dashed border-border px-3 text-sm text-muted-foreground hover:border-primary">
              <Upload className="h-4 w-4" aria-hidden />
              <span>{file ? file.name : draft.sourceImageUrl ? "Replace drawing" : "Choose a file"}</span>
              <input
                type="file"
                aria-label="Floor plan drawing"
                accept="image/png,image/jpeg,image/webp,image/svg+xml,application/pdf"
                className="sr-only"
                onChange={(event) => onFile(event.target.files?.[0] ?? null)}
              />
            </label>
          </div>
          <AdminField label="Plan name">
            <AdminInput aria-label="Plan name" value={draft.name} onChange={(e) => patch({ name: e.target.value })} placeholder="Ante-room bungalow" />
          </AdminField>
          <AdminField label="Building type">
            <AdminSelect aria-label="Building type" value={draft.typeKey} onChange={(e) => patch({ typeKey: e.target.value })}>
              <option value="">Choose…</option>
              {types.map((type) => (
                <option key={type.key} value={type.key}>
                  {type.label}
                </option>
              ))}
            </AdminSelect>
          </AdminField>
          <div className="grid grid-cols-2 gap-3">
            <AdminField label="Tier">
              <AdminSelect aria-label="Tier" value={draft.tier} onChange={(e) => patch({ tier: e.target.value as PlanTier })}>
                {PLAN_TIERS.map((tier) => (
                  <option key={tier} value={tier}>
                    {PLAN_TIER_LABELS[tier]}
                  </option>
                ))}
              </AdminSelect>
            </AdminField>
            <AdminField label="Variant letter">
              <AdminInput aria-label="Variant letter" value={draft.variantLabel} maxLength={3} onChange={(e) => patch({ variantLabel: e.target.value.toUpperCase() })} />
            </AdminField>
          </div>
          <AdminField label="Roof type">
            <AdminSelect aria-label="Roof type" value={draft.roofStyle} onChange={(e) => patch({ roofStyle: e.target.value as PlanRoofStyle })}>
              {ROOF_STYLES.map((roof) => (
                <option key={roof} value={roof}>
                  {PLAN_ROOF_LABELS[roof]}
                </option>
              ))}
            </AdminSelect>
          </AdminField>
          <AdminField label="Default ceiling height (m)">
            <input
              aria-label="Default ceiling height (m)"
              type="number"
              step="0.05"
              min={2}
              max={6}
              className={`${cell} h-11`}
              value={Number.isFinite(draft.ceilingHeightM) ? draft.ceilingHeightM : ""}
              onChange={(e) => patch({ ceilingHeightM: numberOrNull(e.target.value) ?? Number.NaN })}
            />
          </AdminField>
          <div className="md:col-span-2">
            <AdminField label="Summary (optional)">
              <AdminTextarea aria-label="Summary" rows={2} value={draft.summary} onChange={(e) => patch({ summary: e.target.value })} />
            </AdminField>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-2">
          <AdminButton icon={ScanLine} onClick={extract} loading={busy === "extract"} disabled={!file || busy !== ""}>
            Extract rooms with AI
          </AdminButton>
          <AdminButton variant="secondary" icon={Plus} onClick={() => patch({ rooms: [...draft.rooms, emptyRoom()] })}>
            Add room by hand
          </AdminButton>
        </div>
        {warnings.length > 0 && (
          <ul className="mt-3 list-disc space-y-1 pl-5 text-xs text-amber-700 dark:text-amber-300" aria-label="Extraction warnings">
            {warnings.map((warning, index) => (
              <li key={index}>{warning}</li>
            ))}
          </ul>
        )}
      </AdminCard>

      <div className="grid gap-6 xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <AdminCard>
          <h2 className="mb-3 text-base font-semibold">Uploaded drawing</h2>
          {previewUrl ? (
            file?.type === "application/pdf" || /\.pdf($|\?)/i.test(previewUrl) ? (
              <object data={previewUrl} type="application/pdf" className="h-[480px] w-full rounded-md border border-border" aria-label="Uploaded drawing">
                <a href={previewUrl}>Open the PDF</a>
              </object>
            ) : (
              <img src={previewUrl} alt="Uploaded drawing" className="w-full rounded-md border border-border object-contain" decoding="async" loading="lazy" />
            )
          ) : (
            <p className="text-sm text-muted-foreground">No drawing uploaded yet.</p>
          )}
        </AdminCard>

        <AdminCard>
          <h2 className="mb-3 text-base font-semibold">2. Verify rooms</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm" aria-label="Room schedule">
              <thead className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="py-1 pr-2">Room</th>
                  <th className="pr-2">Type</th>
                  <th className="pr-2">Length m</th>
                  <th className="pr-2">Width m</th>
                  <th className="pr-2">Ceiling m</th>
                  <th className="pr-2">Doors</th>
                  <th className="pr-2">Windows</th>
                  <th className="pr-2">Floor</th>
                  <th className="pr-2">Read</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {draft.rooms.map((room, index) => {
                  const flagged = issues.some((issue) => issue.target === room.id && issue.level === "error");
                  return (
                    <tr key={room.id} className={flagged ? "bg-red-500/5" : undefined}>
                      <td className="py-1 pr-2">
                        <input aria-label={`Room ${index + 1} name`} className={cell} value={room.name} onChange={(e) => patchRoom(room.id, { name: e.target.value })} />
                      </td>
                      <td className="pr-2">
                        <select aria-label={`Room ${index + 1} type`} className={cell} value={room.spaceType} onChange={(e) => patchRoom(room.id, { spaceType: e.target.value as SpaceType })}>
                          {SPACE_TYPES.map((type) => (
                            <option key={type} value={type}>
                              {SPACE_TYPE_LABELS[type]}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="pr-2">
                        <input aria-label={`Room ${index + 1} length`} type="number" step="0.05" className={cell} value={room.lengthM ?? ""} onChange={(e) => patchRoom(room.id, { lengthM: numberOrNull(e.target.value) })} />
                      </td>
                      <td className="pr-2">
                        <input aria-label={`Room ${index + 1} width`} type="number" step="0.05" className={cell} value={room.widthM ?? ""} onChange={(e) => patchRoom(room.id, { widthM: numberOrNull(e.target.value) })} />
                      </td>
                      <td className="pr-2">
                        <input aria-label={`Room ${index + 1} ceiling`} type="number" step="0.05" placeholder={String(draft.ceilingHeightM)} className={cell} value={room.ceilingHeightM ?? ""} onChange={(e) => patchRoom(room.id, { ceilingHeightM: numberOrNull(e.target.value) })} />
                      </td>
                      <td className="pr-2">
                        <input aria-label={`Room ${index + 1} doors`} type="number" min={0} className={cell} value={room.doors} onChange={(e) => patchRoom(room.id, { doors: Math.max(0, numberOrNull(e.target.value) ?? 0) })} />
                      </td>
                      <td className="pr-2">
                        <input aria-label={`Room ${index + 1} windows`} type="number" min={0} className={cell} value={room.windows} onChange={(e) => patchRoom(room.id, { windows: Math.max(0, numberOrNull(e.target.value) ?? 0) })} />
                      </td>
                      <td className="pr-2">
                        <select aria-label={`Room ${index + 1} floor`} className={cell} value={room.floor} onChange={(e) => patchRoom(room.id, { floor: Number(e.target.value) })}>
                          {[0, 1, 2, 3].map((floor) => (
                            <option key={floor} value={floor}>
                              {floor === 0 ? "Ground" : `Floor ${floor}`}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="pr-2 text-xs tabular-nums text-muted-foreground">
                        {room.confidence === null ? "manual" : `${Math.round(room.confidence * 100)}%`}
                      </td>
                      <td>
                        <button type="button" aria-label={`Remove room ${index + 1}`} className="rounded p-1 text-muted-foreground hover:text-red-600" onClick={() => patch({ rooms: draft.rooms.filter((entry) => entry.id !== room.id) })}>
                          <Trash2 className="h-4 w-4" aria-hidden />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          {draft.rooms.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No rooms yet. Extract them from the drawing or add them by hand.</p>}

          <h3 className="mb-2 mt-6 text-sm font-semibold">Door and window schedule</h3>
          <p className="mb-2 text-xs text-muted-foreground">Leave empty to use standard sizes from each room's door and window counts.</p>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-sm" aria-label="Opening schedule">
              <thead className="text-left text-[11px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="py-1 pr-2">Code</th>
                  <th className="pr-2">Kind</th>
                  <th className="pr-2">Label</th>
                  <th className="pr-2">Width mm</th>
                  <th className="pr-2">Height mm</th>
                  <th className="pr-2">Qty</th>
                  <th className="pr-2">Rooms (comma separated)</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {draft.openings.map((opening, index) => (
                  <tr key={opening.id}>
                    <td className="py-1 pr-2"><input aria-label={`Opening ${index + 1} code`} className={cell} value={opening.code} onChange={(e) => patchOpening(opening.id, { code: e.target.value })} /></td>
                    <td className="pr-2">
                      <select aria-label={`Opening ${index + 1} kind`} className={cell} value={opening.kind} onChange={(e) => patchOpening(opening.id, { kind: e.target.value as "door" | "window" })}>
                        <option value="door">Door</option>
                        <option value="window">Window</option>
                      </select>
                    </td>
                    <td className="pr-2"><input aria-label={`Opening ${index + 1} label`} className={cell} value={opening.label} onChange={(e) => patchOpening(opening.id, { label: e.target.value })} /></td>
                    <td className="pr-2"><input aria-label={`Opening ${index + 1} width`} type="number" className={cell} value={opening.widthMm ?? ""} onChange={(e) => patchOpening(opening.id, { widthMm: numberOrNull(e.target.value) })} /></td>
                    <td className="pr-2"><input aria-label={`Opening ${index + 1} height`} type="number" className={cell} value={opening.heightMm ?? ""} onChange={(e) => patchOpening(opening.id, { heightMm: numberOrNull(e.target.value) })} /></td>
                    <td className="pr-2"><input aria-label={`Opening ${index + 1} quantity`} type="number" min={1} className={cell} value={opening.quantity} onChange={(e) => patchOpening(opening.id, { quantity: Math.max(1, numberOrNull(e.target.value) ?? 1) })} /></td>
                    <td className="pr-2"><input aria-label={`Opening ${index + 1} rooms`} className={cell} value={opening.rooms.join(", ")} onChange={(e) => patchOpening(opening.id, { rooms: e.target.value.split(",").map((name) => name.trim()).filter(Boolean) })} /></td>
                    <td>
                      <button type="button" aria-label={`Remove opening ${index + 1}`} className="rounded p-1 text-muted-foreground hover:text-red-600" onClick={() => patch({ openings: draft.openings.filter((entry) => entry.id !== opening.id) })}>
                        <Trash2 className="h-4 w-4" aria-hidden />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-2 flex gap-2">
            <AdminButton variant="secondary" icon={Plus} onClick={() => patch({ openings: [...draft.openings, emptyOpening("door")] })}>Add door</AdminButton>
            <AdminButton variant="secondary" icon={Plus} onClick={() => patch({ openings: [...draft.openings, emptyOpening("window")] })}>Add window</AdminButton>
          </div>
        </AdminCard>
      </div>

      <AdminCard>
        <h2 className="mb-3 text-base font-semibold">3. Check and publish</h2>
        {plan ? (
          <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
            <dl className="grid grid-cols-2 gap-3 text-sm" aria-label="Plan totals">
              <div><dt className="text-xs text-muted-foreground">Floor area</dt><dd className="font-semibold tabular-nums" data-testid="preset-floor-area">{plan.floorAreaM2} m²</dd></div>
              <div><dt className="text-xs text-muted-foreground">Wall area (both faces, before openings)</dt><dd className="font-semibold tabular-nums">{plan.wallAreaM2} m²</dd></div>
              <div><dt className="text-xs text-muted-foreground">External wall</dt><dd className="font-semibold tabular-nums">{externalWall} m</dd></div>
              <div><dt className="text-xs text-muted-foreground">Internal wall</dt><dd className="font-semibold tabular-nums">{internalWall} m</dd></div>
              <div className="col-span-2">
                <dt className="text-xs text-muted-foreground">Live cost in {marketCode} ({PLAN_TIER_LABELS[draft.tier]} tier, priced stages)</dt>
                <dd className="text-lg font-bold tabular-nums" data-testid="preset-price">
                  {price ? formatByCode(price.total, price.currency) : "Not priced: this market has no verified price book yet"}
                </dd>
              </div>
            </dl>
            <div
              className="rounded-md border border-border bg-muted/30 [&>svg]:h-auto [&>svg]:w-full"
              aria-label="Generated FRELUX plan"
              dangerouslySetInnerHTML={{
                __html: planSvg(plan.geometry, {
                  title: plan.name,
                  subtitle: plan.typeLabel,
                  widthM: plan.footprint.lengthM,
                  depthM: plan.footprint.widthM,
                  totalAreaM2: plan.floorAreaM2,
                }),
              }}
            />
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Choose a building type and size at least one room to see the plan and its price.</p>
        )}
        <p className="mt-3 text-xs text-muted-foreground">
          The generated plan packs the verified rooms; it is not a copy of the architect's layout. Prices come from the room schedule; the wall runs are measured from the packed plan.
        </p>

        {longSpanRooms.length > 0 && (
          <fieldset className="mt-4 space-y-1 rounded-md border border-amber-500/40 p-3 text-sm">
            <legend className="px-1 font-medium">Long sides to confirm</legend>
            <p className="text-xs text-muted-foreground">
              Tick only if the drawing really shows this size. Changing the length or width clears the tick.
            </p>
            {longSpanRooms.map(({ room, index, sideM }) => (
              <label key={room.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={isLongSpanConfirmed(room)}
                  onChange={(e) => patchRoom(room.id, { longSpanConfirmedM: e.target.checked ? sideM : null })}
                />
                <span>
                  {`Room ${index + 1} (${room.name.trim() || "Unnamed room"}): ${sideM} m is correct`}
                </span>
              </label>
            ))}
          </fieldset>
        )}

        {issues.length > 0 && (
          <ul className="mt-4 space-y-1 text-sm" aria-label="Checks before publishing">
            {issues.map((issue, index) => (
              <li key={index} className={issue.level === "error" ? "text-red-700 dark:text-red-300" : "text-amber-700 dark:text-amber-300"}>
                {issue.level === "error" ? "Error: " : "Check: "}
                {issue.message}
              </li>
            ))}
          </ul>
        )}

        <div className="mt-4 flex flex-wrap gap-2">
          <AdminButton variant="secondary" icon={Save} onClick={() => save("draft")} loading={busy === "save"} disabled={busy !== "" || !draft.name.trim() || !draft.typeKey}>
            Save draft
          </AdminButton>
          <AdminButton icon={Send} onClick={() => save("published")} loading={busy === "publish"} disabled={busy !== "" || errors.length > 0}>
            Publish
          </AdminButton>
        </div>
      </AdminCard>
    </div>
  );
}
