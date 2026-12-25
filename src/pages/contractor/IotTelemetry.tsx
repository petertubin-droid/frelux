/**
 * IoT & Telematics — FRELUX engine #7 UI (M1). Contractor
 * workspace page.
 *
 * Owner-scoped device onboarding for the strict ingest API:
 *  - register a device (API key generated client-side, hashed
 *    server-stored, raw key shown EXACTLY ONCE),
 *  - record explicit data-collection consent (ingestion refuses
 *    devices without it),
 *  - pause / retire / delete devices,
 *  - browse validated telemetry with quality flags.
 *
 * Honest disclosures everywhere: the app never writes telemetry
 * directly (ingest is the service-role edge function), and
 * out-of-range values are stored as SUSPECT, never silently
 * accepted.
 */

import { useCallback, useEffect, useRef, useState } from "react";
import { useMarket } from "@/lib/international/market-context";
import {
  DEVICE_TYPES,
  deleteDevice,
  listDeviceTelemetry,
  listDevices,
  listIotSafetyThresholds,
  recordConsent,
  registerDevice,
  setDeviceStatus,
  type DeviceType,
  type IotDeviceRow,
  type TelemetryRow,
} from "@/lib/iot/device-client";
import { useAuth } from "@/lib/auth";
import {
  classifySiteConditions,
  computeNurseSaulMaturity,
  VIBRATION_EVIDENCE_DISCLOSURE,
} from "@/lib/iot/signal-mapping";
import {
  IOT_CONNECTOR_DISCLOSURE,
  IOT_PROVIDER_REGISTRY,
  resolveProviderDisclosure,
} from "@/lib/iot/iot-providers";
import {
  evaluateSafetyAlerts,
  type IotSafetyThresholdRow,
} from "@/lib/iot/safety-alerts";
import { useSeo } from "@/lib/seo";
import { Loader2, Radio, Plus, ShieldCheck, X, Copy } from "lucide-react";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";
import PageHeader from "@/components/ui/PageHeader";
import Container from "@/components/ui/Container";

type FreshKey = { deviceId: string; apiKey: string } | null;

const MARKET_CODES = [
  "NG",
  "US",
  "GB",
  "CA",
  "AU",
  "DE",
  "IN",
  "GH",
  "KE",
  "ZA",
  "JP",
  "FR",
  "BR",
  "SA",
  "AE",
  "CN",
  "ID",
  "MX",
  "KR",
  "IT",
] as const;

const DEVICE_TYPE_LABELS: Record<DeviceType, string> = {
  concrete_maturity_sensor: "Concrete maturity sensor",
  weather_station: "Weather station",
  vibration_monitor: "Vibration monitor",
  gps_tracker: "GPS tracker",
  generic_telemetry: "Generic telemetry device",
};

const inputClass =
  "w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus-visible:ring-2 focus-visible:ring-primary";

export default function IotTelemetry() {
  const { t: tr } = useLanguage();
  useSeo({
    title: "IoT & Telematics | FRELUX Contractor Workspace",
    description:
      "Register project IoT devices with consent-gated, key-authenticated telemetry ingestion and validated signal quality.",
    noIndex: true,
  });
  const { user } = useAuth();
  const [devices, setDevices] = useState<IotDeviceRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [freshKey, setFreshKey] = useState<FreshKey>(null);
  const [selectedDevice, setSelectedDevice] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryRow[]>([]);
  const [telemetryLoading, setTelemetryLoading] = useState(false);
  const [safetyThresholds, setSafetyThresholds] = useState<
    IotSafetyThresholdRow[]
  >([]);
  // A failed threshold read must not look like "nothing breached".
  const [safetyError, setSafetyError] = useState(false);
  const [listError, setListError] = useState<string | null>(null);
  const [telemetryError, setTelemetryError] = useState<string | null>(null);
  const [copyNote, setCopyNote] = useState<string | null>(null);
  // One action at a time per device (pause, activate, delete, consent).
  const [deviceBusy, setDeviceBusy] = useState<string | null>(null);
  const [consentDraft, setConsentDraft] = useState<{
    deviceId: string;
    scope: string;
  } | null>(null);
  const submitting = useRef(false);
  const telemetryRequest = useRef(0);
  const { marketCode: visitorMarket } = useMarket();
  const visitorCode = (visitorMarket ?? "").toUpperCase();
  const [marketTouched, setMarketTouched] = useState(false);

  const [form, setForm] = useState({
    name: "",
    device_type: "concrete_maturity_sensor" as DeviceType,
    market_code: "NG",
    provider: "",
    consent_scope: "",
  });
  const [busy, setBusy] = useState(false);

  // The market follows the visitor's market until the owner picks one; it
  // used to open on Nigeria for everyone.
  useEffect(() => {
    if (marketTouched) return;
    if ((MARKET_CODES as readonly string[]).includes(visitorCode)) {
      setForm((f) => ({ ...f, market_code: visitorCode }));
    }
  }, [visitorCode, marketTouched]);

  const refresh = useCallback(async () => {
    try {
      setDevices(await listDevices());
      setListError(null);
    } catch (e) {
      // A failed read used to read "No devices registered yet".
      setListError(
        e instanceof Error ? e.message : "We could not load your devices.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadThresholds = useCallback(async () => {
    try {
      setSafetyThresholds(await listIotSafetyThresholds());
      setSafetyError(false);
    } catch {
      setSafetyThresholds([]);
      setSafetyError(true);
    }
  }, []);

  useEffect(() => {
    if (user) {
      void refresh();
      void loadThresholds();
    } else {
      setLoading(false);
    }
  }, [user, refresh, loadThresholds]);

  const loadTelemetry = useCallback(async (deviceId: string) => {
    const request = ++telemetryRequest.current;
    setSelectedDevice(deviceId);
    // Never show one device's readings under another device.
    setTelemetry([]);
    setTelemetryError(null);
    setTelemetryLoading(true);
    try {
      const rows = await listDeviceTelemetry(deviceId);
      if (request !== telemetryRequest.current) return;
      setTelemetry(rows);
    } catch (e) {
      if (request !== telemetryRequest.current) return;
      setTelemetryError(
        e instanceof Error ? e.message : "We could not load the readings.",
      );
    } finally {
      if (request === telemetryRequest.current) setTelemetryLoading(false);
    }
  }, []);

  const toggleStatus = async (d: IotDeviceRow) => {
    if (deviceBusy) return;
    setDeviceBusy(d.id);
    try {
      await setDeviceStatus(d.id, d.status === "active" ? "paused" : "active");
      setError(null);
      await refresh();
    } catch (e) {
      setError(
        `Could not ${d.status === "active" ? "pause" : "activate"} ${d.name}: ${
          e instanceof Error ? e.message : "please try again"
        }`,
      );
    } finally {
      setDeviceBusy(null);
    }
  };

  const removeDevice = async (d: IotDeviceRow) => {
    if (deviceBusy) return;
    if (
      typeof window !== "undefined" &&
      typeof window.confirm === "function" &&
      !window.confirm(
        `Delete ${d.name}? Its stored readings go with it and its API key stops working.`,
      )
    ) {
      return;
    }
    setDeviceBusy(d.id);
    try {
      await deleteDevice(d.id);
      setError(null);
      if (selectedDevice === d.id) {
        telemetryRequest.current++;
        setSelectedDevice(null);
        setTelemetry([]);
        setTelemetryError(null);
        setTelemetryLoading(false);
      }
      if (freshKey?.deviceId === d.id) setFreshKey(null);
      await refresh();
    } catch (e) {
      setError(
        `Could not delete ${d.name}: ${
          e instanceof Error ? e.message : "please try again"
        }`,
      );
    } finally {
      setDeviceBusy(null);
    }
  };

  const saveConsent = async () => {
    if (!consentDraft || deviceBusy) return;
    const scope = consentDraft.scope.trim();
    if (!scope) {
      setError("Say what this device collects before recording consent.");
      return;
    }
    setDeviceBusy(consentDraft.deviceId);
    try {
      await recordConsent(consentDraft.deviceId, scope);
      setConsentDraft(null);
      setError(null);
      await refresh();
    } catch (e) {
      setError(
        `Consent was not recorded: ${
          e instanceof Error ? e.message : "please try again"
        }`,
      );
    } finally {
      setDeviceBusy(null);
    }
  };

  const copyKey = async (apiKey: string) => {
    try {
      if (!navigator.clipboard?.writeText) throw new Error("no clipboard");
      await navigator.clipboard.writeText(apiKey);
      setCopyNote("Key copied.");
    } catch {
      setCopyNote("Could not copy. Select the key and copy it by hand.");
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    // A double tap used to register two devices (two keys, one shown).
    if (submitting.current) return;
    if (!form.name.trim() || !form.consent_scope.trim()) {
      setError("Device name and consent scope are both required.");
      return;
    }
    submitting.current = true;
    setBusy(true);
    setError(null);
    let registered = false;
    try {
      const { device, api_key } = await registerDevice({
        name: form.name.trim(),
        device_type: form.device_type,
        market_code: form.market_code,
        provider: form.provider.trim() || null,
      });
      registered = true;
      // The raw key exists only now. Show it before anything else can fail:
      // a consent failure used to lose the key of a device already created.
      setFreshKey({ deviceId: device.id, apiKey: api_key });
      setCopyNote(null);
      setForm({
        name: "",
        device_type: "concrete_maturity_sensor",
        market_code: form.market_code,
        provider: "",
        consent_scope: "",
      });
      try {
        // consent gate: owner records explicit scope at registration
        await recordConsent(device.id, form.consent_scope.trim());
      } catch (ce) {
        setError(
          `${device.name} was registered, but consent was not recorded (${
            ce instanceof Error ? ce.message : "unknown error"
          }). Its readings are refused until you record consent below.`,
        );
      }
      await refresh();
    } catch (e) {
      if (!registered) {
        setError(e instanceof Error ? e.message : "Registration failed");
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  };

  if (!user) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-2xl font-bold">IoT &amp; Telematics</h1>
        <p className="mt-3 text-muted-foreground">
          {tr(
            "Sign in to register project devices and view validated telemetry.",
          )}
        </p>
      </div>
    );
  }

  return (
    <>
      <PageHeader
        variant="data"
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: tr("IoT & Telematics") },
        ]}
        eyebrow="FRELUX Contractor"
        title={tr("IoT & Telematics")}
        subtitle={tr(
          "Consent gated, key authenticated device ingestion with strict signal validation.",
        )}
      />

      <Container className="max-w-6xl pb-12 pt-8">
        {error && (
          <div
            role="alert"
            className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
          >
            {error}
          </div>
        )}

        {freshKey && (
          <div className="mt-6 rounded-2xl border border-primary/40 bg-primary/5 p-5">
            <div className="flex items-center gap-2 font-semibold">
              <ShieldCheck className="size-5 text-primary" aria-hidden />
              Device API key — shown once, never stored in plaintext
            </div>
            <div className="mt-3 flex flex-wrap items-center gap-3">
              <code className="flex-1 overflow-x-auto rounded-lg bg-muted px-3 py-2 text-xs">
                {freshKey.apiKey}
              </code>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => void copyKey(freshKey.apiKey)}
                aria-label={tr("Copy device API key")}
              >
                <Copy className="size-4" aria-hidden /> {tr("Copy")}
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setFreshKey(null);
                  setCopyNote(null);
                }}
                aria-label={tr("Dismiss key")}
              >
                <X className="size-4" aria-hidden /> {tr("Done")}
              </Button>
            </div>
            {copyNote && (
              <p role="status" className="mt-2 text-xs">
                {copyNote}
              </p>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              POST readings to the ingest endpoint as{" "}
              <code>{`{ "device_id": "${freshKey.deviceId}", "api_key": "<key>", "readings": [{ "metric", "value", "unit", "recorded_at" }] }`}</code>
              . The key is stored only as a SHA-256 hash; if you lose it,
              register a replacement device.
            </p>
          </div>
        )}

        <section className="mt-8 rounded-2xl border border-border bg-card p-5 shadow-sm">
          <h2 className="text-lg font-bold">
            {tr("Verified provider catalog")}
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {IOT_CONNECTOR_DISCLOSURE}
          </p>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {IOT_PROVIDER_REGISTRY.map((p) => (
              <li key={p.id} className="rounded-xl border border-border p-3">
                <p className="text-sm font-semibold">
                  {p.name}
                  <span className="ml-2 rounded-full bg-muted px-2 py-0.5 text-xs font-medium uppercase text-muted-foreground">
                    {p.deviceType.replace(/_/g, " ")}
                  </span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {p.capabilities}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  Verified {p.verifiedDate} from{" "}
                  <a
                    className="underline"
                    href={p.sourceUrl}
                    target="_blank"
                    rel="noreferrer noopener"
                  >
                    {new URL(p.sourceUrl).hostname}
                  </a>
                </p>
              </li>
            ))}
          </ul>
        </section>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Plus className="size-5 text-primary" aria-hidden />{" "}
              {tr("Register device")}
            </h2>
            <form className="mt-4 space-y-3" onSubmit={submit}>
              <label className="grid gap-1 text-xs font-medium">
                {tr("Device name")}
                <input
                  className={inputClass}
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder={tr("Pour 12 — maturity sensor")}
                />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {tr("Device type")}
                <select
                  className={inputClass}
                  value={form.device_type}
                  onChange={(e) =>
                    setForm({
                      ...form,
                      device_type: e.target.value as DeviceType,
                    })
                  }
                >
                  {DEVICE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {DEVICE_TYPE_LABELS[t]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {tr("Market")}
                <select
                  className={inputClass}
                  value={form.market_code}
                  onChange={(e) => {
                    setMarketTouched(true);
                    setForm({ ...form, market_code: e.target.value });
                  }}
                >
                  {MARKET_CODES.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {tr("Provider (optional)")}
                <input
                  className={inputClass}
                  value={form.provider}
                  onChange={(e) =>
                    setForm({ ...form, provider: e.target.value })
                  }
                  placeholder={tr("Sensor vendor / fleet operator")}
                />
              </label>
              <label className="grid gap-1 text-xs font-medium">
                {tr("Consent scope")}
                <input
                  className={inputClass}
                  value={form.consent_scope}
                  onChange={(e) =>
                    setForm({ ...form, consent_scope: e.target.value })
                  }
                  placeholder={tr(
                    "What this device collects, e.g. in-place concrete temperature",
                  )}
                />
              </label>
              <Button type="submit" disabled={busy} className="w-full">
                {busy ? (
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                ) : (
                  "Register device"
                )}
              </Button>
            </form>
            <p className="mt-4 text-xs text-muted-foreground">
              Registration records your explicit consent for the stated scope.
              Devices without recorded consent are refused at ingestion, and
              telemetry rows are written only by the validated ingest endpoint.
            </p>
          </section>

          <section className="rounded-2xl border border-border bg-card p-5 shadow-sm">
            <h2 className="text-lg font-bold">{tr("Your devices")}</h2>
            {loading ? (
              <div className="flex justify-center py-8">
                <Loader2
                  className="size-6 animate-spin text-muted-foreground"
                  aria-hidden
                />
              </div>
            ) : listError ? (
              <div
                role="alert"
                className="mt-4 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
              >
                <p>We could not load your devices. {listError}</p>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mt-2"
                  onClick={() => {
                    setLoading(true);
                    void refresh();
                  }}
                >
                  Try again
                </Button>
              </div>
            ) : devices.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                No devices registered yet. Registered devices appear here with
                their consent status and latest telemetry.
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {devices.map((d) => (
                  <li
                    key={d.id}
                    className="rounded-xl border border-border p-4 transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-semibold">{d.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {DEVICE_TYPE_LABELS[d.device_type as DeviceType] ??
                            d.device_type}
                          {" · "}
                          {d.market_code}
                          {d.provider ? ` · ${d.provider}` : ""}
                        </p>
                      </div>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          d.status === "active"
                            ? "bg-primary/10 text-primary"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {d.status}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {d.consent_granted_at ? (
                        <>
                          <ShieldCheck
                            className="mr-1 inline size-3.5 text-primary"
                            aria-hidden
                          />
                          Consent recorded
                          {d.consent_scope ? `: ${d.consent_scope}` : ""}
                        </>
                      ) : (
                        "No consent recorded — ingestion refused"
                      )}
                      {d.last_seen_at &&
                        ` · last seen ${new Date(d.last_seen_at).toLocaleString()}`}
                      {` · retention ${d.retention_days} days`}
                    </p>
                    {(() => {
                      const rp = resolveProviderDisclosure(d.provider);
                      return rp.provider ? (
                        <p className="mt-2 rounded-lg bg-muted px-2 py-1 text-xs text-muted-foreground">
                          {rp.disclosure}
                        </p>
                      ) : null;
                    })()}
                    {!d.consent_granted_at &&
                      (consentDraft?.deviceId === d.id ? (
                        <div className="mt-3 flex flex-wrap items-end gap-2">
                          <label className="grid flex-1 gap-1 text-xs font-medium">
                            {`What ${d.name} collects`}
                            <input
                              className={inputClass}
                              value={consentDraft.scope}
                              onChange={(e) =>
                                setConsentDraft({
                                  deviceId: d.id,
                                  scope: e.target.value,
                                })
                              }
                            />
                          </label>
                          <Button
                            type="button"
                            size="sm"
                            disabled={deviceBusy === d.id}
                            onClick={() => void saveConsent()}
                          >
                            Save consent
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setConsentDraft(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      ) : (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="mt-3"
                          aria-label={`Record consent for ${d.name}`}
                          onClick={() =>
                            setConsentDraft({
                              deviceId: d.id,
                              scope: d.consent_scope ?? "",
                            })
                          }
                        >
                          Record consent
                        </Button>
                      ))}
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        aria-pressed={selectedDevice === d.id}
                        onClick={() => void loadTelemetry(d.id)}
                      >
                        {tr("View telemetry")}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={deviceBusy === d.id}
                        aria-label={`${
                          d.status === "active" ? "Pause" : "Activate"
                        } ${d.name}`}
                        onClick={() => void toggleStatus(d)}
                      >
                        {d.status === "active" ? "Pause" : "Activate"}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="text-destructive"
                        disabled={deviceBusy === d.id}
                        aria-label={`Delete ${d.name}`}
                        onClick={() => void removeDevice(d)}
                      >
                        {tr("Delete")}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {selectedDevice && (
              <div className="mt-6">
                {safetyError && (
                  <div
                    role="alert"
                    className="mb-5 rounded-xl border border-destructive/40 bg-destructive/5 p-4 text-sm"
                  >
                    <p className="font-semibold">
                      Safety thresholds could not be loaded, so these readings
                      have not been checked for breaches.
                    </p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() => void loadThresholds()}
                    >
                      Try again
                    </Button>
                  </div>
                )}
                {(() => {
                  const device = devices.find((d) => d.id === selectedDevice);
                  const type = device?.device_type as DeviceType | undefined;
                  const safety = device
                    ? evaluateSafetyAlerts({
                        deviceType: type ?? "generic_telemetry",
                        marketCode: device.market_code,
                        telemetry,
                        thresholds: safetyThresholds,
                      })
                    : [];
                  return safety.length > 0 ? (
                    <div className="mb-5 rounded-xl border border-destructive/40 bg-destructive/5 p-4">
                      <h3 className="text-sm font-bold">
                        {tr("Safety alerts")}
                      </h3>
                      {safety.map((v) =>
                        v.verdict === "alert" &&
                        v.alerts &&
                        v.alerts.length > 0 ? (
                          v.alerts.map((a) => (
                            <p
                              key={a.thresholdId}
                              className="mt-2 text-sm font-semibold text-destructive"
                            >
                              {a.metric}: latest {a.latestValue}{" "}
                              {a.thresholdUnit} at{" "}
                              {new Date(a.latestAt).toLocaleString()} breaches
                              the reviewed{" "}
                              {a.direction === "above" ? "maximum" : "minimum"}{" "}
                              {a.thresholdValue} {a.thresholdUnit} (worst{" "}
                              {a.worstValue}, {a.breachCount} reading
                              {a.breachCount > 1 ? "s" : ""}). Basis: {a.basis}.
                              Reviewed by {a.reviewerName}
                              {a.reviewedAt
                                ? ` on ${new Date(a.reviewedAt).toLocaleDateString()}`
                                : ""}
                              .{a.disclosure}
                            </p>
                          ))
                        ) : (
                          <p
                            key={v.metric}
                            className="mt-2 text-xs text-muted-foreground"
                          >
                            {v.metric}: {v.disclosure}
                          </p>
                        ),
                      )}
                    </div>
                  ) : null;
                })()}
                {(() => {
                  const device = devices.find((d) => d.id === selectedDevice);
                  const type = device?.device_type as DeviceType | undefined;
                  const maturity =
                    type === "concrete_maturity_sensor"
                      ? computeNurseSaulMaturity(telemetry)
                      : null;
                  const conditions =
                    type === "weather_station"
                      ? classifySiteConditions(telemetry)
                      : null;
                  return (
                    <div className="mb-5 rounded-xl border border-border bg-muted/40 p-4">
                      <h3 className="text-sm font-bold">
                        {tr("Derived project state")}
                      </h3>
                      {maturity?.status === "computed" ? (
                        <>
                          <p className="mt-2 text-sm">
                            Nurse-Saul maturity index:{" "}
                            <strong>
                              {maturity.totalMaturityIndex.toFixed(0)} °C·h
                            </strong>{" "}
                            (≈ {maturity.equivalentAgeHours20C.toFixed(1)} h at
                            20 °C, across {maturity.segments.length} segment
                            {maturity.segments.length > 1 ? "s" : ""} from{" "}
                            {maturity.readingCount} valid readings)
                          </p>
                          <p className="mt-2 text-xs text-muted-foreground">
                            {maturity.disclosure}
                          </p>
                        </>
                      ) : maturity?.status === "refused" ? (
                        <p className="mt-2 text-sm text-muted-foreground">
                          {maturity.reason}
                        </p>
                      ) : null}
                      {conditions && (
                        <>
                          <p className="mt-2 text-sm">
                            Site conditions: <strong>{conditions.label}</strong>
                            {conditions.asOf &&
                              ` as of ${new Date(conditions.asOf).toLocaleString()}`}
                          </p>
                          <p className="mt-1 text-xs text-muted-foreground">
                            Basis: {conditions.basis} — {conditions.disclosure}
                          </p>
                        </>
                      )}
                      {type === "vibration_monitor" && (
                        <p className="mt-2 text-xs text-muted-foreground">
                          {VIBRATION_EVIDENCE_DISCLOSURE}
                        </p>
                      )}
                      {!maturity &&
                        !conditions &&
                        type !== "vibration_monitor" && (
                          <p className="mt-2 text-xs text-muted-foreground">
                            {tr(
                              "No state mapping is derived for this device type yet.",
                            )}
                          </p>
                        )}
                    </div>
                  );
                })()}
                <h3 className="font-semibold">{tr("Telemetry")}</h3>
                {telemetryError ? (
                  <div
                    role="alert"
                    className="mt-2 rounded-xl border border-destructive/40 bg-destructive/10 px-4 py-3 text-sm text-destructive"
                  >
                    <p>We could not load the readings. {telemetryError}</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-2"
                      onClick={() => void loadTelemetry(selectedDevice)}
                    >
                      Try again
                    </Button>
                  </div>
                ) : telemetryLoading ? (
                  <div className="flex justify-center py-6">
                    <Loader2
                      className="size-5 animate-spin text-muted-foreground"
                      aria-hidden
                    />
                  </div>
                ) : telemetry.length === 0 ? (
                  <p className="mt-2 text-sm text-muted-foreground">
                    {tr("No validated readings stored for this device yet.")}
                  </p>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="text-muted-foreground">
                        <tr>
                          <th className="py-1.5 pr-4">{tr("Recorded")}</th>
                          <th className="py-1.5 pr-4">{tr("Metric")}</th>
                          <th className="py-1.5 pr-4">{tr("Value")}</th>
                          <th className="py-1.5 pr-4">{tr("Quality")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {telemetry.slice(0, 50).map((t) => (
                          <tr key={t.id} className="border-t border-border">
                            <td className="py-1.5 pr-4">
                              {new Date(t.recorded_at).toLocaleString()}
                            </td>
                            <td className="py-1.5 pr-4">{t.metric}</td>
                            <td className="py-1.5 pr-4">
                              {t.value} {t.unit}
                            </td>
                            <td className="py-1.5 pr-4">
                              <span
                                className={`rounded-full px-2 py-0.5 ${
                                  t.quality_flag === "valid"
                                    ? "bg-primary/10 text-primary"
                                    : "bg-destructive/10 text-destructive"
                                }`}
                                title={t.notes ?? undefined}
                              >
                                {t.quality_flag}
                              </span>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {telemetry.length > 50 && (
                      <p className="mt-2 text-xs text-muted-foreground">
                        Showing the latest 50 of {telemetry.length} readings.
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </Container>
    </>
  );
}
