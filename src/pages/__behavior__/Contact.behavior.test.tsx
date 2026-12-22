/**
 * Contact page, as a visitor uses it. The page, its validation and the
 * Field wiring are real; only the Supabase client and analytics stand in.
 * Turnstile has no site key in tests, so the bot check passes as
 * "not configured", as it does on a deployment without one.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Contact from "@/pages/Contact";

const inserts: Record<string, unknown>[] = [];
const invokes: unknown[] = [];
let insertResult: { data: unknown; error: unknown } = {
  data: { id: "msg-1" },
  error: null,
};
let insertGate: Promise<void> = Promise.resolve();

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => ({
      insert: (row: Record<string, unknown>) => {
        inserts.push({ table, ...row });
        return {
          select: () => ({
            maybeSingle: async () => {
              await insertGate;
              return insertResult;
            },
          }),
        };
      },
    }),
    functions: {
      invoke: (name: string, opts: unknown) => {
        invokes.push({ name, opts });
        return Promise.resolve({ data: null, error: null });
      },
    },
  },
}));

const tracked: unknown[] = [];
vi.mock("@/lib/analytics", () => ({
  track: (...args: unknown[]) => tracked.push(args),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <Contact />
    </MemoryRouter>,
  );
}

function fill(values: Partial<Record<"name" | "email" | "subject" | "message", string>>) {
  const box = {
    name: screen.getByLabelText("Your name"),
    email: screen.getByLabelText("Email"),
    subject: screen.getByLabelText("Subject"),
    message: screen.getByLabelText("Message"),
  };
  for (const [k, v] of Object.entries(values)) {
    fireEvent.change(box[k as keyof typeof box], { target: { value: v } });
  }
  return box;
}

const send = () =>
  fireEvent.click(screen.getByRole("button", { name: /send message/i }));

beforeEach(() => {
  inserts.length = 0;
  invokes.length = 0;
  tracked.length = 0;
  insertResult = { data: { id: "msg-1" }, error: null };
  insertGate = Promise.resolve();
});

describe("Contact page (behaviour)", () => {
  it("sends a trimmed message once, emails the team, says it was sent and clears the form", async () => {
    renderPage();
    const box = fill({
      name: "  Ada Obi ",
      // Phone keyboards often add a space after an autocompleted address.
      email: "ada@example.com ",
      subject: " Paint for a 3-bedroom flat ",
      message: "  How many buckets for 120 m2 of walls?  ",
    });
    send();

    expect(await screen.findByText(/Message sent/)).toBeTruthy();
    expect(inserts).toEqual([
      {
        table: "contact_messages",
        name: "Ada Obi",
        email: "ada@example.com",
        subject: "Paint for a 3-bedroom flat",
        message: "How many buckets for 120 m2 of walls?",
      },
    ]);
    expect(invokes).toEqual([
      { name: "send-email", opts: { body: { type: "contact", id: "msg-1" } } },
    ]);
    expect(tracked).toEqual([
      ["contact_form_submitted", { subject: "Paint for a 3-bedroom flat" }],
    ]);
    expect((box.name as HTMLInputElement).value).toBe("");
    expect((box.message as HTMLTextAreaElement).value).toBe("");

    // Starting the next message removes the old "sent" banner.
    fill({ name: "Ada" });
    expect(screen.queryByText(/Message sent/)).toBeNull();
  });

  it("names every empty or invalid box, ties each message to its box and sends nothing", async () => {
    renderPage();
    fill({ email: "ada@example", message: "Hi there" });
    send();

    expect(await screen.findByText("Please enter your name")).toBeTruthy();
    expect(screen.getByText("Enter a valid email address")).toBeTruthy();
    expect(screen.getByText("Add a short subject")).toBeTruthy();
    expect(screen.getByText("Message should be at least 10 characters")).toBeTruthy();

    const email = screen.getByLabelText("Email");
    expect(email.getAttribute("aria-invalid")).toBe("true");
    const describedBy = email.getAttribute("aria-describedby")!;
    expect(document.getElementById(describedBy)?.textContent).toBe(
      "Enter a valid email address",
    );
    expect(inserts).toHaveLength(0);

    // Fixing a box clears only its own message.
    fill({ email: "ada@example.com" });
    expect(screen.queryByText("Enter a valid email address")).toBeNull();
    expect(email.getAttribute("aria-invalid")).toBeNull();
    expect(screen.getByText("Please enter your name")).toBeTruthy();
  });

  it("refuses text longer than the database accepts and says by how much", async () => {
    renderPage();
    fill({
      name: "A".repeat(201),
      email: "ada@example.com",
      subject: "S".repeat(200), // exactly the limit is fine
      message: "m".repeat(10_001),
    });
    send();

    expect(
      await screen.findByText("Keep your name to 200 characters (now 201)"),
    ).toBeTruthy();
    expect(
      screen.getByText("Keep the message to 10,000 characters (now 10,001)"),
    ).toBeTruthy();
    expect(screen.queryByText(/Keep the subject/)).toBeNull();
    expect(inserts).toHaveLength(0);
  });

  it("a double tap sends the message once", async () => {
    let release!: () => void;
    insertGate = new Promise<void>((r) => (release = r));
    renderPage();
    fill({
      name: "Ada",
      email: "ada@example.com",
      subject: "Quote",
      message: "Please call me about tiling.",
    });
    const button = screen.getByRole("button", { name: /send message/i });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(await screen.findByRole("button", { name: /sending/i })).toBeTruthy();
    release();
    expect(await screen.findByText(/Message sent/)).toBeTruthy();
    expect(inserts).toHaveLength(1);
  });

  it("a refused insert keeps the typed message and offers email and WhatsApp", async () => {
    insertResult = { data: null, error: { code: "P0001", message: "boom" } };
    renderPage();
    const box = fill({
      name: "Ada",
      email: "ada@example.com",
      subject: "Quote",
      message: "Please call me about tiling.",
    });
    send();

    expect(await screen.findByText("Unable to send message right now.")).toBeTruthy();
    expect(screen.queryByText(/Message sent/)).toBeNull();
    expect((box.message as HTMLTextAreaElement).value).toBe(
      "Please call me about tiling.",
    );
    expect(invokes).toHaveLength(0);
    expect(tracked).toHaveLength(0);
    const alert = screen.getByText("Unable to send message right now.").closest("[role=alert]")!;
    expect(alert.querySelector('a[href^="mailto:"]')).toBeTruthy();
    expect(alert.querySelector('a[href*="wa.me"], a[href*="whatsapp"]')).toBeTruthy();
  });

  it("the daily limit per email address is named instead of a generic failure", async () => {
    insertResult = {
      data: null,
      error: {
        code: "42501",
        message: 'new row violates row-level security policy for table "contact_messages"',
      },
    };
    renderPage();
    fill({
      name: "Ada",
      email: "ada@example.com",
      subject: "Quote",
      message: "Eleventh message today.",
    });
    send();

    expect(
      await screen.findByText(
        "This email address has reached today's limit of 10 messages.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("Unable to send message right now.")).toBeNull();
  });

  it("a thrown network error is reported, not left on Sending…", async () => {
    insertGate = Promise.reject(new Error("Failed to fetch"));
    insertGate.catch(() => undefined);
    renderPage();
    fill({
      name: "Ada",
      email: "ada@example.com",
      subject: "Quote",
      message: "Please call me about tiling.",
    });
    send();
    expect(await screen.findByText("Unable to send message right now.")).toBeTruthy();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /send message/i })).toBeTruthy(),
    );
  });
});
