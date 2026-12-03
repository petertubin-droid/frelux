/**
 * The homepage questions, stated once.
 *
 * The page renders them, the browser marks them up as FAQPage schema, and the
 * prerender writes the same schema into the static HTML that search engines
 * read. They live here, away from the page component, so the generator can
 * import the list without pulling in React.
 *
 * Answers are plain text and follow the same rules as src/config/tool-faqs.ts:
 * no markup, no tax percentage, nothing the product does not do.
 */

export interface HomeFaq {
  question: string;
  answer: string;
}

export const HOME_FAQS: HomeFaq[] = [
  {
    question: "Is FRELUX free to use?",
    answer:
      "The calculators are free to open and use with no trial wall, and no account is needed to calculate. Paint, tile, screeding, POP and the other trade calculators return the full result free. Eleven heavier engineering tools, including foundation sizing, reinforcement, structural design, earthworks and the Build-to-Roof Estimator, show the inputs, the working and the first lines of the result free and unlock the full design sheet on a paid plan. Advertising sits in clearly labeled slots and never influences a calculation.",
  },
  {
    question: "How accurate are the estimates?",
    answer:
      "Calculators use industry-standard formulas for surface area, coverage rates, waste allowance, and labour, and every estimate shows its full breakdown so you can verify each number. Estimates are guidance, not a guarantee, so confirm final quantities and prices with your supplier or contractor before you commit money.",
  },
  {
    question:
      "What makes FRELUXTOOLS different from a standard online construction calculator?",
    answer:
      "A standard calculator answers one question about one trade. FRELUXTOOLS holds 100+ calculators covering structure, formwork and props, MEP, external works and finishes, all reading from the same market price book, so the quantities from one tool can go straight into a priced Bill of Quantities, a verified quote a client can check with a QR code, and the site expense ledger. Every estimate shows its working, and a figure the product cannot verify is shown as unpriced rather than guessed.",
  },
  {
    question:
      "How do I work out how many steel props, scaffold boards or blocks a job needs?",
    answer:
      "Open the Build-to-Roof Estimator for props under a slab or stair: it sizes the slab and stair, then counts the props, formwork and concrete, and shows a rent-versus-buy comparison on the prop rate you enter. Use the Scaffolding calculator for the scaffold itself: perimeter and height become face area, lifts, bays, standards, ledgers, boards and ties, with hire cost for your rate and period. Blockwork comes from the masonry and blockwork calculators, which use the block size your market actually sells.",
  },
  {
    question: "Do I need an account?",
    answer:
      "No. All public tools run directly in your browser without sign-up. Creating a free account only adds extras like saved projects, templates, and client estimates.",
  },
  {
    question: "Which countries and markets does FRELUX support?",
    answer:
      "FRELUX tools are available to users in multiple markets, but support varies by calculator and location. Construction methods, measurement units, languages, and verified local price data are not uniform across every market. Where a verified local price book is available, it can be loaded; otherwise, you can enter local rates and review the estimate assumptions before use.",
  },
  {
    question: "Can contractors use the estimates with clients?",
    answer:
      "Yes. Estimates and bills of quantities can be exported, printed, or shared with a client through a link, so you can present a transparent, itemized number instead of a single figure.",
  },
  {
    question: "Who writes the guides in the Learn Hub?",
    answer:
      "Guides are written and reviewed by the FRELUX Team, with practical construction detail and honest numbers, and no sponsored content. When prices or products change, guides are reviewed again. You can report an error from any article.",
  },
  {
    question: "What is a FRELUX Verified Quote?",
    answer:
      "When enabled before exporting, FRELUX stamps a unique Verification ID and QR code onto your BOQ PDF and anchors its cryptographic SHA-256 fingerprint to the Bitcoin blockchain via OpenTimestamps. Any client, lender, or stakeholder can scan the QR code to confirm the quote hasn't been altered after issue.",
  },
  {
    question:
      "Are my private project details or client names published on the blockchain?",
    answer:
      "No. Only an anonymous cryptographic hash (digital fingerprint) of the document is anchored to the Bitcoin blockchain. Your project details, pricing, and client information remain private and are only viewable via your unique Verification ID.",
  },
  {
    question: 'Why does my verified quote say "Awaiting Bitcoin Confirmation"?',
    answer:
      "Your quote is immediately verifiable via its FRELUX Verification ID the moment you export it. OpenTimestamps batches proofs into Bitcoin blocks asynchronously, which typically takes a few hours to reach full on-chain confirmation.",
  },
  {
    question: "How does FRELUX PAY work for global subscriptions?",
    answer:
      "FRELUX PAY lets builders, contractors, and firms anywhere in the world pay for Pro plans and digital tools directly in Bitcoin and 200+ cryptocurrencies via NOWPayments, which avoids cross-border card declines, currency conversion hurdles, and third-party payment delays.",
  },
  {
    question:
      "How long does it take for my Pro features to activate after paying with Bitcoin?",
    answer:
      "Once your Bitcoin transaction receives the required network confirmation, your FRELUX Pro account activates automatically and your receipt appears in your dashboard transaction history.",
  },
  {
    question: "How do I create a BOQ with FRELUX?",
    answer:
      "Save an estimate from a calculator or template, open the BOQ generator, choose your measurement standard and generate the quote. Each line shows its quantity, unit, rate and source, and you can export the result as a PDF.",
  },
  {
    question: "Can I use local prices and pay in Bitcoin?",
    answer:
      "Estimates use the price book of the market you choose, in that market's currency, and you can replace any rate with your supplier's. Separately, you can pay for a plan in local currency or in Bitcoin. Bitcoin does not change estimate prices.",
  },
];
