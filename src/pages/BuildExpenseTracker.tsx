import React from "react";
import { useSeo } from "@/lib/seo";
import Container from "@/components/ui/Container";
import PageHeader from "@/components/ui/PageHeader";
import BuildExpenseTrackerComponent from "@/components/diaspora/BuildExpenseTrackerComponent";

export default function BuildExpenseTracker() {
  useSeo({
    canonicalPath: "/build-expense-tracker",
    title: "Diaspora Build Expense & Receipt Tracker | FRELUX",
    description:
      "Record sponsor disbursements against a local-currency construction budget, attach receipt images, and export a browser-stored ledger. Exchange rates are entered by the user; records are not independently verified.",
  });

  return (
    <Container className="py-8">
      <PageHeader
        title="Diaspora Build Expense & Receipt Tracker"
        subtitle="Record funding and site-currency amounts against your selected market’s budget. Attach supporting images and export a local ledger; receipt images do not verify payment or delivery."
      />
      <div className="mt-6">
        <BuildExpenseTrackerComponent />
      </div>
    </Container>
  );
}
