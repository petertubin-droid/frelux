import Container from "@/components/ui/Container";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";

/**
 * Bottom-of-page positioning section.
 *
 * It carries the long-tail search language (pre-construction, quantity
 * surveying, shoring, BOQ) below the tools, where it does not compete with the
 * hero. Every claim here is one the product actually makes: the calculator
 * count is the catalogue's route count, the market count is the market set in
 * capability-registry, props hire-vs-buy comes from the build-to-roof engine,
 * Counter-Vision and FRELUX VERIFY are real pages, and the expense ledger is
 * BuildExpenseTracker. No testimonials, no user counts, no invented figures.
 */
export function AboutPlatform() {
  return (
    <section
      className="border-t border-white/5 bg-background py-16"
      aria-labelledby="about-frelux-heading"
    >
      <Container>
        <div className="mx-auto max-w-3xl">
          <h2
            id="about-frelux-heading"
            className="font-hero text-2xl font-semibold tracking-tight text-foreground sm:text-3xl"
          >
            Complete Pre-Construction &amp; Site Estimation Software for
            Builders, Engineers and Homeowners
          </h2>
          <p className="mt-5 text-base leading-relaxed text-muted-foreground">
            Whether you are pricing a 3-bedroom duplex from foundation to roof
            or auditing a contractor&apos;s material schedule on site,
            FRELUXTOOLS replaces guesswork with transparent, trade-calibrated
            construction math. Unlike a single-trade calculator, the catalogue
            covers every phase of a modern building project.
          </p>

          <div className="mt-8 space-y-6">
            <div>
              <h3 className="text-base font-semibold text-foreground">
                Substructure and structural engineering
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Foundation concrete volumes, strip, raft and pad footings,
                columns, beams, suspended slabs, stair flights, reinforcement
                bar schedules in stock lengths, and blockwork quantities
                calibrated to the wall system each market actually builds.
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold text-foreground">
                Formwork, props and scaffolding
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Steel props under slabs and stairs with a rent-versus-buy
                comparison, formwork areas, and a scaffolding calculator that
                turns perimeter and height into face area, lifts, bays,
                standards, ledgers, boards and ties, with the hire cost for your
                rate and period.
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold text-foreground">
                MEP and external works
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Cable sizing, conduit and wiring runs, distribution boards,
                solar PV and generator sizing, plumbing pipe runs, septic tanks
                and soakaways, drainage, rainwater goods, and perimeter fencing
                and gates.
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold text-foreground">
                Interior and exterior finishing
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Paint litres from product coverage, screeding, POP ceilings and
                mesh, floor and wall tiles, plaster and render systems, and
                exterior wall systems including EIFS and DEFS.
              </p>
            </div>

            <div>
              <h3 className="text-base font-semibold text-foreground">
                Field counting, verified BOQs and site tracking
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                Count delivered blocks, bags and tiles from a photo with
                Counter-Vision, turn quantities into a priced Bill of
                Quantities, export a FRELUX VERIFY quote with a QR code a client
                can check, put the work out for supplier and contractor bids,
                and track every site payment against your budget, stage by stage,
                in{" "}
                <Link
                  to="/track-my-build"
                  className="font-medium text-primary hover:underline"
                >
                  Track My Build
                </Link>
                .
              </p>
            </div>
          </div>

          <Link
            to="/construction-tools"
            className="mt-9 inline-flex items-center gap-2 text-sm font-semibold text-primary hover:text-primary/80"
          >
            Browse the full calculator catalogue
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </Container>
    </section>
  );
}

export default AboutPlatform;
