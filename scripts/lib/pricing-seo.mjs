/**
 * FRELUX Pricing SEO constants, structured data, and prerender content.
 *
 * Stated once so the React client in src/pages/Pricing.tsx, the prerenderer in
 * scripts/prerender.mjs, and the crawler body in scripts/seo-content-map.mjs
 * describe the exact same pricing tiers, canonical USD figures, multi-market
 * currency options, and FAQ entries.
 *
 * src/lib/__tests__/pricing-seo-parity.test.ts fails on any drift.
 */

export const PRICING_SEO_TITLE =
  "Construction Calculator Pricing & Plans | FRELUX";

export const PRICING_SEO_DESCRIPTION =
  "Compare FRELUX plans for builders and engineers. Free calculators, Pro tools, and Premium engineering with multi-market pricing in USD, NGN, and crypto.";

export const SITE_URL = "https://freluxtools.com";

export const PRICING_STRUCTURED_DATA = [
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      {
        "@type": "ListItem",
        position: 1,
        name: "Home",
        item: SITE_URL,
      },
      {
        "@type": "ListItem",
        position: 2,
        name: "Pricing",
        item: `${SITE_URL}/pricing`,
      },
    ],
  },
  {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "FRELUX Premium",
    description:
      "Premium subscription for FRELUX engineering calculators, AI estimation tools, and Pro Connect messaging.",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    publisher: {
      "@type": "Organization",
      name: "FRELUX",
      url: SITE_URL,
    },
    offers: [
      {
        "@type": "Offer",
        name: "Pro Monthly",
        price: "4.99",
        priceCurrency: "USD",
        url: `${SITE_URL}/pricing`,
        availability: "https://schema.org/InStock",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: "4.99",
          priceCurrency: "USD",
          billingDuration: 1,
          billingIncrement: 1,
          unitCode: "MON",
        },
      },
      {
        "@type": "Offer",
        name: "Pro Annual",
        price: "49.99",
        priceCurrency: "USD",
        url: `${SITE_URL}/pricing`,
        availability: "https://schema.org/InStock",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: "49.99",
          priceCurrency: "USD",
          billingDuration: 12,
          billingIncrement: 1,
          unitCode: "MON",
        },
      },
      {
        "@type": "Offer",
        name: "Premium Monthly",
        price: "9.99",
        priceCurrency: "USD",
        url: `${SITE_URL}/pricing`,
        availability: "https://schema.org/InStock",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: "9.99",
          priceCurrency: "USD",
          billingDuration: 1,
          billingIncrement: 1,
          unitCode: "MON",
        },
      },
      {
        "@type": "Offer",
        name: "Premium Annual",
        price: "99.99",
        priceCurrency: "USD",
        url: `${SITE_URL}/pricing`,
        availability: "https://schema.org/InStock",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: "99.99",
          priceCurrency: "USD",
          billingDuration: 12,
          billingIncrement: 1,
          unitCode: "MON",
        },
      },
      {
        "@type": "Offer",
        name: "Enterprise Monthly",
        price: "49.99",
        priceCurrency: "USD",
        url: `${SITE_URL}/pricing`,
        availability: "https://schema.org/InStock",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: "49.99",
          priceCurrency: "USD",
          billingDuration: 1,
          billingIncrement: 1,
          unitCode: "MON",
        },
      },
      {
        "@type": "Offer",
        name: "Enterprise Annual",
        price: "499.99",
        priceCurrency: "USD",
        url: `${SITE_URL}/pricing`,
        availability: "https://schema.org/InStock",
        priceSpecification: {
          "@type": "UnitPriceSpecification",
          price: "499.99",
          priceCurrency: "USD",
          billingDuration: 12,
          billingIncrement: 1,
          unitCode: "MON",
        },
      },
    ],
  },
  {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: [
      {
        "@type": "Question",
        name: "Do paid plans remove advertisements across FRELUX?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. All paid subscriptions (Pro, Premium, and Enterprise) completely remove third-party and banner advertisements across every tool, calculator, and dashboard.",
        },
      },
      {
        "@type": "Question",
        name: "Can I upgrade or downgrade my FRELUX plan later?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. You can switch plans at any time. If you upgrade, you'll only pay the prorated difference. Downgrades take effect at the end of your current billing cycle.",
        },
      },
      {
        "@type": "Question",
        name: "What payment methods does FRELUX accept?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Subscription prices are in US dollars. Paystack handles naira cards, bank transfer and USSD in Nigeria, Ghana, South Africa and Kenya; Flutterwave handles international cards. A naira-paying card is charged the naira equivalent quoted at checkout.",
        },
      },
      {
        "@type": "Question",
        name: "Do I need to be logged in to subscribe?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "Yes. You'll need a free FRELUX account first. After subscribing, your premium features activate instantly.",
        },
      },
      {
        "@type": "Question",
        name: "What happens when my FRELUX subscription expires?",
        acceptedAnswer: {
          "@type": "Answer",
          text: "You'll automatically revert to the Free plan. Your saved projects and data remain intact, you just lose access to premium tools until you renew.",
        },
      },
    ],
  },
];

export const PRICING_PAGE_CONTENT = `<h1>Construction Calculator Pricing &amp; Plans</h1><nav aria-label="Breadcrumb"><a href="/">Home</a> &rsaquo; Pricing</nav><p>FRELUX provides construction estimation and material calculation software built for builders, estimators, and engineers. Basic material calculators are free for everyone, while heavy engineering engines, structural analysis, project management, and ad-free workflows are unlocked through flexible subscriptions.</p><p>All subscriptions are anchored in transparent US dollars, with native multi-market currency settlement including Nigerian Naira (NGN), African domestic banking rails, international credit cards, and cryptocurrency.</p><h2>Plans for Every Stage of Construction</h2><h3>Free Plan</h3><p>Essential material tools for planning standard residential and finishing work. Free to use with community support.</p><ul><li>Basic finishing calculators: Paint, Screeding, POP Ceiling, and Tile calculators</li><li>Community marketplace access</li><li>Public Pro Connect contractor profile</li><li>Ad-supported interface</li></ul><h3>Pro Plan: $4.99 / month ($49.99 / year)</h3><p>Designed for active contractors and self-builders managing active job sites. Save up to 17 percent with annual billing.</p><ul><li>Everything in Free</li><li>100 percent Ad-Free experience across all tools and dashboards</li><li>Unlimited AI photo estimations for job site takeoffs</li><li>Build-to-Roof cost estimator with complete structural stage breakdown</li><li>Dedicated painting cost estimator and screeding cost estimator</li><li>Project management dashboard</li><li>Save up to 25 active construction projects</li><li>Priority email support</li></ul><h3>Premium Plan: $9.99 / month ($99.99 / year) &ndash; Most Popular</h3><p>The complete professional engineering toolkit for general contractors, civil engineers, and quantity surveyors. Save up to 17 percent on annual billing.</p><ul><li>Everything in Pro</li><li>Structural load calculator (beams, columns, and slabs)</li><li>Foundation designer and soil bearing takeoff</li><li>Construction sequence planner and project timeline estimator</li><li>AI colour consultation and AI project assistant</li><li>Unlimited saved projects with live versioning</li><li>Full building template downloads and custom room schedules</li><li>Direct Pro Connect client messaging and verified lead routing</li><li>Dedicated customer support line</li></ul><h3>Enterprise Plan: $49.99 / month ($499.99 / year)</h3><p>Engineered for construction firms, engineering consultancies, and multi-team operations.</p><ul><li>Everything in Premium</li><li>Multi-seat team accounts and centralized team billing</li><li>Custom material pricing books and regional rate cards</li><li>White-label client PDF exports and custom branding</li><li>API access and programmatic webhook integrations</li><li>Dedicated account manager with SLA and 99.9 percent uptime guarantee</li><li>Custom integrations for enterprise resource planning systems</li></ul><h2>Multi-Market Currency and Local Settlement</h2><p>FRELUX supports international construction teams operating across multiple markets. Subscriptions provide clear, predictable billing without hidden conversion markups:</p><ul><li><strong>Canonical US Dollar Pricing</strong>: All plan prices are anchored in US dollars ($4.99, $9.99, and $49.99 monthly) with two months free on annual plans.</li><li><strong>African Domestic Rails via Paystack</strong>: Direct domestic debit cards (Verve, Visa, Mastercard), bank transfers, and USSD in Nigeria (NGN), Ghana (GHS), Kenya (KES), and South Africa (ZAR). Subscribers paying in Nigeria are quoted fixed domestic naira amounts (5,000 NGN monthly for Pro, 15,000 NGN monthly for Premium, 50,000 NGN monthly for Enterprise) with zero foreign transaction fees.</li><li><strong>International Cards via Flutterwave</strong>: Global multi-currency card processing across 30+ regional markets, including Euros (EUR), British Pounds (GBP), Canadian Dollars (CAD), Australian Dollars (AUD), UAE Dirhams (AED), and Saudi Riyals (SAR).</li><li><strong>Cryptocurrency via NOWPayments</strong>: Instant global checkout for Bitcoin (BTC) and major cryptocurrencies at canonical exchange rates with instant account activation.</li><li><strong>No Surprise Fees</strong>: The exact local currency amount displayed at checkout is the exact amount charged to your card or account.</li></ul><h2>Plan Feature Comparison</h2><table><thead><tr><th>Feature</th><th>Free</th><th>Pro ($4.99/mo)</th><th>Premium ($9.99/mo)</th><th>Enterprise ($49.99/mo)</th></tr></thead><tbody><tr><td>Annual price (2 months free)</td><td>$0</td><td>$49.99 / year</td><td>$99.99 / year</td><td>$499.99 / year</td></tr><tr><td>Third-party advertisements</td><td>Banner ads displayed</td><td>100% Ad-Free</td><td>100% Ad-Free</td><td>100% Ad-Free</td></tr><tr><td>Finishing calculators (Paint, Tile, POP, Screed)</td><td>Full access</td><td>Full access</td><td>Full access</td><td>Full access</td></tr><tr><td>Engineering tools (Structural, Foundation, Beams)</td><td>Inputs and preview only</td><td>Inputs and preview only</td><td>Full engineering takeoffs</td><td>Full engineering takeoffs</td></tr><tr><td>Build-to-Roof whole house estimator</td><td>First lines free</td><td>Full project breakdown</td><td>Full project breakdown</td><td>Full project breakdown</td></tr><tr><td>AI Photo Estimator</td><td>Ad-supported credits</td><td>Unlimited takeoffs</td><td>Unlimited takeoffs</td><td>Unlimited takeoffs</td></tr><tr><td>Saved project limit</td><td>None</td><td>Up to 25 projects</td><td>Unlimited projects</td><td>Unlimited projects</td></tr><tr><td>Custom price books and rate cards</td><td>Standard regional books</td><td>Standard regional books</td><td>Standard regional books</td><td>Custom rate cards</td></tr><tr><td>Pro Connect network</td><td>Public profile</td><td>Public profile</td><td>Direct messaging and leads</td><td>Priority network ranking</td></tr><tr><td>Customer support</td><td>Community forum</td><td>Priority support</td><td>Dedicated support line</td><td>Dedicated account manager</td></tr></tbody></table><h2>Frequently Asked Questions</h2><h3>Do paid plans remove advertisements across FRELUX?</h3><p>Yes. All paid subscriptions (Pro, Premium, and Enterprise) completely remove third-party and banner advertisements across every tool, calculator, and dashboard.</p><h3>Can I upgrade or downgrade my FRELUX plan later?</h3><p>Yes. You can switch plans at any time. If you upgrade, you will only pay the prorated difference. Downgrades take effect at the end of your current billing cycle.</p><h3>What payment methods does FRELUX accept?</h3><p>Subscription prices are in US dollars. Paystack handles naira cards, bank transfer and USSD in Nigeria, Ghana, South Africa and Kenya; Flutterwave handles international cards. A naira-paying card is charged the naira equivalent quoted at checkout.</p><h3>Do I need to be logged in to subscribe?</h3><p>Yes. You will need a free FRELUX account first. After subscribing, your premium features activate instantly.</p><h3>What happens when my FRELUX subscription expires?</h3><p>You will automatically revert to the Free plan. Your saved projects and data remain intact, you just lose access to premium tools until you renew.</p><h2>Explore Construction Tools and Ready-Made Templates</h2><p>Experience FRELUX before subscribing by running practical takeoffs on your building measurements:</p><ul><li><a href="/construction-tools/">All Construction Calculators</a>: Browse the full library of 30+ quantity and cost estimation tools.</li><li><a href="/templates/">Building Templates</a>: Pre-configured schedules for standard residential and commercial rooms.</li><li><a href="/boq-generator/">BOQ Generator</a>: Build, price, and export comprehensive bills of quantities.</li><li><a href="/verify/">Blockchain Verification</a>: Learn how FRELUX stamps cryptographic proofs on exported documents.</li><li><a href="/login/?redirect=/pricing">Sign In or Create an Account</a>: Register your free FRELUX account and choose your plan.</li></ul>`;
