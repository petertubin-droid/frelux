import { Link } from "react-router-dom";
import { FileUp, ListChecks, Ruler, Scale } from "lucide-react";

import Container from "@/components/ui/Container";
import ToolShell from "@/components/tools/ToolShell";
import AdSlot from "@/components/ui/AdSlot";
import { Button } from "@/components/ui/shadcn/button";
import { useLanguage } from "@/lib/i18n";

/**
 * What a signed-out visitor sees at /blueprint-takeoff.
 *
 * The takeoff tool parses uploaded drawings only for a signed-in person
 * (cb4ee29), so it stays behind RequireSession. Redirecting everyone else to
 * /login turned the page into "Sign In or Create Account" for Google and for a
 * visitor arriving from a search. This page keeps the tool's own title,
 * heading and description (ToolShell reads them from the catalogue), says what
 * the tool does, and sends the visitor to sign in and straight back here.
 */
const STEPS = [
  {
    icon: FileUp,
    title: "Open a plan",
    text: "Load a PDF or image drawing, or a DXF file. The drawing stays in your browser.",
  },
  {
    icon: Scale,
    title: "Calibrate the scale",
    text: "Mark one dimension you know on the sheet, or use a printed scale note, so every measurement is in real units.",
  },
  {
    icon: Ruler,
    title: "Measure and count",
    text: "Trace lengths and areas, count doors, windows and fittings, and file each mark under a trade category.",
  },
  {
    icon: ListChecks,
    title: "Export and compare",
    text: "Export the takeoff schedule as CSV, send quantities to the calculators, and compare a revised drawing with the earlier one.",
  },
] as const;

export default function BlueprintTakeoffIntro() {
  const { t } = useLanguage();
  const back = encodeURIComponent("/blueprint-takeoff/");
  return (
    <ToolShell
      route="/blueprint-takeoff"
      disclaimerText="Plan scale, scan resolution, drawing distortion, and manual measurement points affect accuracy. Cross-check takeoff quantities against the source drawings and site conditions; this tool does not provide structural design or code-compliance approval."
      backTo="/construction-tools"
      backLabel="All tools"
    >
      <Container as="main" className="space-y-6 py-6 sm:py-8">
        <section
          aria-labelledby="takeoff-sign-in"
          className="rounded-xl border border-primary/20 bg-primary/5 p-5"
        >
          <h2
            id="takeoff-sign-in"
            className="text-lg font-semibold text-foreground"
          >
            {t("Sign in to start a takeoff")}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {t(
              "The takeoff tool needs a free FRELUX account. After signing in you come straight back to this page.",
            )}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button asChild>
              <Link to={`/login?redirect=${back}`}>{t("Sign in")}</Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/register">{t("Create a free account")}</Link>
            </Button>
          </div>
        </section>

        <section aria-labelledby="takeoff-how">
          <h2
            id="takeoff-how"
            className="text-lg font-semibold text-foreground"
          >
            {t("How the plan takeoff works")}
          </h2>
          <ol className="mt-3 grid gap-3 sm:grid-cols-2">
            {STEPS.map(({ icon: Icon, title, text }) => (
              <li
                key={title}
                className="flex gap-3 rounded-lg border border-border bg-card p-4"
              >
                <Icon aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                <div>
                  <h3 className="font-medium text-foreground">{t(title)}</h3>
                  <p className="mt-1 text-sm text-muted-foreground">{t(text)}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>

        <AdSlot slotKey="calculator_mid" className="mt-8" />
      </Container>
    </ToolShell>
  );
}
