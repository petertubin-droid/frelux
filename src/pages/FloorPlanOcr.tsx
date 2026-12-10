/**
 * Floor plan OCR: the public door to the reading engine.
 *
 * A visitor searching "read a floor plan from a photo" lands here, reads what the
 * engine does and does not do, tries it on their own drawing, and takes the
 * result into the Plan Studio. The page is prerendered with its own copy and FAQ
 * because the search result is the product here.
 */
import { useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Camera, Ruler, ScanText } from "lucide-react";

import PageHeader from "@/components/ui/PageHeader";
import Container from "@/components/ui/Container";
import OcrDrawingReader from "@/components/plans/OcrDrawingReader";
import { useSeo, useBreadcrumbJsonLd } from "@/lib/seo";
import { stageOcrDocument } from "@/lib/plans/ocr-handoff";

const FAQS = [
  {
    question: "Can I get a floor plan from a photograph of a drawing?",
    answer:
      "Yes. Photograph or scan a printed or hand-drawn plan, and the reader returns the rooms it can see with their sizes, then opens them on the Plan Studio board so you can finish the drawing, place the doors and windows, and price the building.",
  },
  {
    question: "Which dimensions can it read?",
    answer:
      "Millimetres as plans write them (3600), metres (3.6 m), centimetres (360 cm), feet and inches (12'6\"), and bare feet on an imperial drawing. A number with no unit is read as millimetres on a metric drawing and feet on an imperial one, and the review screen says which reading it used.",
  },
  {
    question: "Does it invent rooms or sizes it cannot read?",
    answer:
      "No. A label with no dimension near it is listed as named but not sized, and a dimension with no label becomes an unnamed space rather than a guessed room. Nothing is averaged, filled in or copied from a template.",
  },
  {
    question: "Are doors and windows read from the drawing?",
    answer:
      "Yes, when the drawing marks them: D, D1, W2, DW, door and window words, with a size beside the code when the drawing states one. A mark with no size takes the market standard and the review screen names it, and a room with no marks starts with none rather than a guessed door.",
  },
  {
    question: "What happens after the rooms are read?",
    answer:
      "The rooms become a plan preset in the Plan Studio, where every side is on the drafting grid. From there the plan hydrates the estimators, so the wall, roof, plastering, tiling, painting, electrical and plumbing quantities are measured from the rooms you can see on the board.",
  },
  {
    question: "Is my drawing uploaded anywhere?",
    answer:
      "No. The text recognition runs in your browser, and the image is not sent to a server. Only the plan you accept is saved, and only where you choose to save it.",
  },
];

export default function FloorPlanOcr() {
  const navigate = useNavigate();

  useSeo({
    title: "Floor plan OCR: read a plan photo into a drawing | FRELUX",
    description:
      "Read a floor plan from a photo: OCR pulls the room names and dimensions off a drawing, then opens them in a free plan editor you can measure and price.",
    canonicalPath: "/floor-plan-ocr",
    keywords:
      "floor plan OCR, read floor plan from photo, extract dimensions from floor plan, plan image to CAD, building plan reader, OCR construction drawings, floor plan to estimate",
  });

  useBreadcrumbJsonLd([
    { name: "Home", path: "/" },
    { name: "Design plans", path: "/design-plans" },
    { name: "Floor plan OCR", path: "/floor-plan-ocr" },
  ]);

  const openInStudio = useCallback(
    (document: Parameters<typeof stageOcrDocument>[0]) => {
      stageOcrDocument(document);
      navigate("/plan-studio?from=ocr");
    },
    [navigate],
  );

  return (
    <div className="min-h-screen bg-background pb-16">
      <PageHeader
        title="Read a floor plan from a photo"
        subtitle="A photograph of a drawing becomes rooms and sizes you can edit, measure and price. The reading happens in your browser."
        backTo="/design-plans"
      />
      <Container className="mt-10">
        <section className="grid gap-6 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="rounded-xl border border-border bg-card p-5">
            <h2 className="font-display text-xl font-bold">Try it on your drawing</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              A straight, evenly lit photograph works best. Scan or photograph the
              plan square to the camera, with the room names and dimension text
              legible.
            </p>
            <OcrDrawingReader
              useLabel="Open in Plan Studio"
              onUse={(document) => openInStudio(document)}
            />
          </div>

          <div className="space-y-4">
            {[
              {
                icon: ScanText,
                title: "It reads the text, not a guess",
                body: "Room names and dimension figures are read from the image, then paired by where they sit on the page: the number beside a room is that room's size.",
              },
              {
                icon: Ruler,
                title: "Your units, your market",
                body: "Millimetres, metres, centimetres, feet and inches, and bare feet on an imperial drawing. A metric drawing's bare 3600 is 3.6 m, not 3600 m.",
              },
              {
                icon: Camera,
                title: "Nothing uploaded, nothing invented",
                body: "Recognition runs in the browser. A label with no size is reported, not guessed, a size with no label becomes an unnamed space you can rename, and an opening the drawing did not size takes the market standard and says so.",
              },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-border bg-card p-4">
                <item.icon className="h-5 w-5 text-primary" aria-hidden />
                <h3 className="mt-2 font-display text-base font-bold">{item.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-12">
          <h2 className="font-display text-2xl font-bold">From a photo to a priced building</h2>
          <ol className="mt-4 grid gap-4 sm:grid-cols-3">
            {[
              {
                step: "1",
                title: "Read the drawing",
                body: "The engine returns every room it can see, with the size it read and how sure it was.",
              },
              {
                step: "2",
                title: "Finish it on the board",
                body: "Plan Studio snaps every side to the drafting grid, so you add the doors and windows and fix what the photograph hid.",
              },
              {
                step: "3",
                title: "Price the same building",
                body: "The board hands the plan to the estimators, which measure the walls, roof, finishes and services from the rooms on it.",
              },
            ].map((item) => (
              <li key={item.step} className="rounded-xl border border-border bg-card p-4">
                <p className="text-xs font-semibold uppercase tracking-widest text-primary">
                  Step {item.step}
                </p>
                <h3 className="mt-1 font-display text-base font-bold">{item.title}</h3>
                <p className="mt-1 text-sm text-muted-foreground">{item.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="mt-12">
          <h2 className="font-display text-2xl font-bold">Questions this reader answers</h2>
          <dl className="mt-4 space-y-4">
            {FAQS.map((entry) => (
              <div key={entry.question} className="rounded-xl border border-border bg-card p-4">
                <dt className="font-semibold text-foreground">{entry.question}</dt>
                <dd className="mt-1 text-sm text-muted-foreground">{entry.answer}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section className="mt-12 rounded-xl border border-border bg-card p-5">
          <h2 className="font-display text-xl font-bold">Where this goes next</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            <a
              href="/plan-studio"
              className="inline-flex items-center gap-1.5 rounded-lg bg-brand-purple px-4 py-2 text-sm font-semibold text-white"
            >
              Open Plan Studio
              <ArrowRight className="h-4 w-4" aria-hidden />
            </a>
            <a
              href="/design-plans"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-4 py-2 text-sm font-semibold"
            >
              Browse the 264 published plans
            </a>
            <a
              href="/building-types"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border px-4 py-2 text-sm font-semibold"
            >
              Building types and room schedules
            </a>
          </div>
        </section>
      </Container>
    </div>
  );
}
