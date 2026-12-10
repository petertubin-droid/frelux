/**
 * Floor plan OCR: the public door to the reading engine.
 *
 * A visitor searching "read a floor plan from a photo" lands here, tries the
 * reader on their own drawing straight away, sees what it reads and what it
 * refuses to guess, and takes the result into the Plan Studio. The page copy,
 * questions and steps come from one module the prerendered HTML also carries,
 * because the search result is the product here.
 */
import { useCallback, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Camera,
  CheckCircle2,
  DoorOpen,
  Globe2,
  Languages,
  LockKeyhole,
  Ruler,
  ScanText,
  ShieldCheck,
} from "lucide-react";

import PageHeader from "@/components/ui/PageHeader";
import Container from "@/components/ui/Container";
import SectionJumpNav from "@/components/ui/SectionJumpNav";
import AdSlot from "@/components/ui/AdSlot";
import { RelatedTools } from "@/components/seo/SeoSections";
import EstimateDisclaimer from "@/components/calculators/EstimateDisclaimer";
import { Badge } from "@/components/ui/shadcn/badge";
import { Button } from "@/components/ui/shadcn/button";
import OcrDrawingReader from "@/components/plans/OcrDrawingReader";
import { useSeo, useBreadcrumbJsonLd, useFaqJsonLd } from "@/lib/seo";
import { stageOcrDocument } from "@/lib/plans/ocr-handoff";
import { useMarket } from "@/lib/international/market-context";
import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { SITE_URL } from "@/lib/site-config";
import {
  FLOOR_PLAN_OCR_DESCRIPTION,
  FLOOR_PLAN_OCR_FAQS,
  FLOOR_PLAN_OCR_KEYWORDS,
  FLOOR_PLAN_OCR_PATH,
  FLOOR_PLAN_OCR_STEPS,
  FLOOR_PLAN_OCR_TITLE,
} from "@/content/floor-plan-ocr";

/** Every format row here is a rule the engine applies and a test pins. */
const READS = [
  {
    label: "Millimetres",
    example: "3600 x 4200",
    note: "Bare figures on a metric drawing",
  },
  {
    label: "Metres",
    example: "3.6 m x 4.2 m · 3,6 x 4,2",
    note: "Decimal point or decimal comma",
  },
  { label: "Centimetres", example: "360 cm x 420 cm", note: "Unit written" },
  {
    label: "Feet and inches",
    example: "12'6\" x 14' · 12 ft 6 in",
    note: "Bare figures read as feet on an imperial drawing",
  },
  {
    label: "Two units at once",
    example: "3.60m x 4.20m (11'10\" x 13'9\")",
    note: "One room, in your system",
  },
  {
    label: "Area only",
    example: "12.5 m² · 135 sq ft · 6帖",
    note: "Drawn square and flagged to reshape",
  },
  {
    label: "Door and window marks",
    example: "D1 900 x 2100 · W2 · 36 x 80",
    note: "Imperial opening sizes read as inches",
  },
];

const HIGHLIGHTS = [
  {
    icon: ScanText,
    title: "Reads the text, never guesses",
    body: "Room names and dimension figures are read from the image and paired by where they sit on the page: the size beside a room is that room's size.",
  },
  {
    icon: Languages,
    title: "11 drawing languages",
    body: "Bedroom, Schlafzimmer, recámara, chambre, 卧室, 洋室 and غرفة نوم all land as a bedroom, measured by the same rules as a room drawn by hand.",
  },
  {
    icon: Ruler,
    title: "Your units, your market",
    body: "Metric or imperial, decimal point or comma. A metric drawing's bare 3600 is 3.6 m, an imperial door's 36 is 36 inches, and the review says which reading it used.",
  },
  {
    icon: LockKeyhole,
    title: "Private by design",
    body: "Recognition runs in your browser. The drawing is not uploaded to a FRELUX server, and only the plan you accept is saved.",
  },
];

export default function FloorPlanOcr() {
  const navigate = useNavigate();
  const { marketCode } = useMarket();
  const [handoffError, setHandoffError] = useState<string | null>(null);
  const planCount = BUILDING_TYPE_CATALOGUE.length * 6;

  const structuredDataArray = useMemo(
    () => [
      {
        "@context": "https://schema.org",
        "@type": "SoftwareApplication",
        name: "FRELUX Floor Plan OCR",
        url: `${SITE_URL}${FLOOR_PLAN_OCR_PATH}/`,
        description: FLOOR_PLAN_OCR_DESCRIPTION,
        applicationCategory: "DesignApplication",
        operatingSystem: "Web",
        isAccessibleForFree: true,
        offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        featureList: [
          "Reads room names and dimensions from a photo or scan of a floor plan",
          "Millimetres, metres, centimetres, feet and inches, decimal comma",
          "Room areas in m², square feet and jō",
          "Door and window marks with stated sizes",
          "11 drawing languages read with English",
          "Runs in the browser, no upload to a server",
          "Opens the result in an editable plan editor",
        ],
      },
      {
        "@context": "https://schema.org",
        "@type": "HowTo",
        name: "How to turn a photo of a floor plan into an editable plan",
        totalTime: "PT2M",
        step: FLOOR_PLAN_OCR_STEPS.map((step, index) => ({
          "@type": "HowToStep",
          position: index + 1,
          name: step.name,
          text: step.text,
        })),
      },
    ],
    [],
  );

  useSeo({
    title: FLOOR_PLAN_OCR_TITLE,
    description: FLOOR_PLAN_OCR_DESCRIPTION,
    canonicalPath: FLOOR_PLAN_OCR_PATH,
    keywords: FLOOR_PLAN_OCR_KEYWORDS,
    structuredDataArray,
  });
  useFaqJsonLd(FLOOR_PLAN_OCR_FAQS);
  useBreadcrumbJsonLd([
    { name: "Design plans", path: "/design-plans" },
    { name: "Floor plan OCR", path: FLOOR_PLAN_OCR_PATH },
  ]);

  const openInStudio = useCallback(
    (document: Parameters<typeof stageOcrDocument>[0]) => {
      if (!stageOcrDocument(document)) {
        setHandoffError(
          "Your browser would not hold the plan for the studio, usually because private browsing or full storage blocks it. Open Plan Studio and read the drawing there instead; it opens straight on the board.",
        );
        return;
      }
      setHandoffError(null);
      navigate("/plan-studio?from=ocr");
    },
    [navigate],
  );

  return (
    <div className="min-h-screen bg-background pb-16">
      <PageHeader
        variant="tool"
        eyebrow="Free · Runs in your browser · 11 languages"
        title="Read a floor plan from a photo"
        subtitle="Photograph a printed or hand-drawn plan. The reader pulls every room name and size off it, in your units, and opens them as an editable plan you can measure and price."
        backTo="/design-plans"
        backLabel="Design plans"
        breadcrumbs={[
          { label: "Home", path: "/" },
          { label: "Design plans", path: "/design-plans" },
          { label: "Floor plan OCR" },
        ]}
      />

      <Container className="mt-8 space-y-12">
        <SectionJumpNav
          label="Jump to a part of this page"
          sections={[
            { id: "ocr-reader", label: "Read a plan" },
            { id: "ocr-how", label: "How it works" },
            { id: "ocr-formats", label: "What it reads" },
            { id: "ocr-limits", label: "Limits" },
            { id: "ocr-faq", label: "Questions" },
          ]}
        />

        <section
          id="ocr-reader"
          className="scroll-mt-24 grid gap-6 lg:grid-cols-[1.15fr_0.85fr]"
        >
          <div className="relative overflow-hidden rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-7">
            <div
              aria-hidden
              className="pointer-events-none absolute -right-24 -top-24 h-64 w-64 rounded-full bg-primary/10 blur-3xl"
            />
            <div className="relative">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="glass-primary">Step 1 of 2</Badge>
                <Badge variant="outline">No sign-up</Badge>
              </div>
              <h2 className="mt-3 font-display text-2xl font-bold tracking-tight">
                Try it on your drawing
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                A straight, evenly lit photo works best: the plan square to the
                camera, with the room names and dimension text sharp enough to
                read.
              </p>
              <OcrDrawingReader
                marketCode={marketCode}
                useLabel="Open in Plan Studio"
                onUse={(document) => openInStudio(document)}
              />
              {handoffError ? (
                <p
                  role="alert"
                  className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300"
                >
                  {handoffError}
                </p>
              ) : null}
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
            {HIGHLIGHTS.map((item) => (
              <div
                key={item.title}
                className="rounded-2xl border border-border bg-card p-5 transition-shadow hover:shadow-md"
              >
                <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <item.icon className="h-5 w-5" aria-hidden />
                </span>
                <h3 className="mt-3 font-display text-base font-bold">
                  {item.title}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {item.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <AdSlot slotKey="calculator_mid" className="my-2" />

        <section id="ocr-how" className="scroll-mt-24">
          <h2 className="font-display text-2xl font-bold tracking-tight">
            From a photo to a priced building
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-muted-foreground">
            Four steps, about two minutes, and every number on the way is one
            you can check.
          </p>
          <ol className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {FLOOR_PLAN_OCR_STEPS.map((step, index) => (
              <li
                key={step.name}
                className="relative rounded-2xl border border-border bg-card p-5"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-bold text-primary-foreground">
                  {index + 1}
                </span>
                <h3 className="mt-3 font-display text-base font-bold">
                  {step.name}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {step.text}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section id="ocr-formats" className="scroll-mt-24">
          <h2 className="font-display text-2xl font-bold tracking-tight">
            What it reads off a drawing
          </h2>
          <div className="mt-5 overflow-x-auto rounded-2xl border border-border bg-card">
            <table className="w-full min-w-[560px] text-left text-sm">
              <caption className="sr-only">
                Dimension formats the reader understands
              </caption>
              <thead className="bg-muted/50 text-xs uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Written as
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Example
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    How it is read
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {READS.map((row) => (
                  <tr key={row.label}>
                    <th
                      scope="row"
                      className="px-4 py-3 font-medium text-foreground"
                    >
                      {row.label}
                    </th>
                    <td className="px-4 py-3 font-mono text-xs">
                      {row.example}
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">
                      {row.note}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {[
              {
                icon: Globe2,
                text: "Room words in 11 languages, from parlour and majlis to LDK",
              },
              {
                icon: DoorOpen,
                text: "Door, window and entrance marks with the size beside them",
              },
              {
                icon: Camera,
                text: "PNG, JPG, WebP and BMP photos and scans up to 20 MB",
              },
            ].map((item) => (
              <p
                key={item.text}
                className="flex items-start gap-2 rounded-xl bg-muted/40 p-3 text-sm text-muted-foreground"
              >
                <item.icon
                  className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                  aria-hidden
                />
                {item.text}
              </p>
            ))}
          </div>
        </section>

        <section
          id="ocr-limits"
          className="scroll-mt-24 rounded-2xl border border-border bg-card p-5 sm:p-7"
        >
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" aria-hidden />
            <h2 className="font-display text-xl font-bold">
              What it will not do
            </h2>
          </div>
          <ul className="mt-4 grid gap-3 text-sm text-muted-foreground sm:grid-cols-2">
            {[
              "Guess a room's size: a name with no size near it is listed, not added.",
              "Name a room it cannot read: a size with no name becomes an unnamed space.",
              "Read walls, symbols or handwriting reliably: it reads printed text, and a rotated or blurred photo loses labels, which the review lists.",
              "Replace a drawing: the board is laid out room by room for measuring, not traced from the photo, so check the arrangement against your plan.",
            ].map((text) => (
              <li key={text} className="flex items-start gap-2">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600"
                  aria-hidden
                />
                {text}
              </li>
            ))}
          </ul>
        </section>

        <section id="ocr-faq" className="scroll-mt-24">
          <h2 className="font-display text-2xl font-bold tracking-tight">
            Questions this reader answers
          </h2>
          <dl className="mt-5 grid gap-4 md:grid-cols-2">
            {FLOOR_PLAN_OCR_FAQS.map((entry) => (
              <div
                key={entry.question}
                className="rounded-2xl border border-border bg-card p-5"
              >
                <dt className="font-semibold text-foreground">
                  {entry.question}
                </dt>
                <dd className="mt-2 text-sm text-muted-foreground">
                  {entry.answer}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        <AdSlot slotKey="calculator_native" className="my-2" />

        <section className="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-primary/10 via-card to-card p-6 sm:p-8">
          <h2 className="font-display text-xl font-bold">
            Where this goes next
          </h2>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">
            No drawing to hand? Start from a published plan or draw one on the
            board.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Button asChild>
              <Link to="/plan-studio">
                Open Plan Studio
                <ArrowRight className="ml-1.5 h-4 w-4" aria-hidden />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/design-plans">
                Browse the {planCount} published plans
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/building-types">
                Building types and room schedules
              </Link>
            </Button>
          </div>
        </section>

        <RelatedTools
          title="Measure and price the plan you read"
          links={[
            {
              label: "Plan Studio",
              path: "/plan-studio",
              description: "Edit rooms, doors and windows on a drafting grid",
            },
            {
              label: "Mathematical Plan Elevation",
              path: "/mathematical-plan-elevation",
              description: "Height, roof area and quantities from dimensions",
            },
            {
              label: "Build-to-Roof Estimator",
              path: "/build-to-roof-estimator",
              description: "Foundation to roof materials and cost",
            },
            {
              label: "Design plans",
              path: "/design-plans",
              description: "Published plans with room and opening schedules",
            },
          ]}
        />

        <EstimateDisclaimer text="Sizes read from a photograph are only as good as the photograph and the drawing. Check every room against the original plan before you measure, order materials or quote." />
      </Container>
    </div>
  );
}
