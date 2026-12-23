/**
 * Partners page, as a visitor uses it. Page and validation are real;
 * only the Supabase client and analytics stand in.
 */
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import Partners from "@/pages/Partners";

const inserts: Record<string, unknown>[] = [];
let result: Promise<{ error: unknown }> = Promise.resolve({ error: null });

vi.mock("@/lib/supabase", () => ({
  supabase: {
    from: (table: string) => ({
      insert: (row: Record<string, unknown>) => {
        inserts.push({ table, ...row });
        return result;
      },
    }),
  },
}));

const tracked: unknown[] = [];
vi.mock("@/lib/analytics", () => ({
  track: (...args: unknown[]) => tracked.push(args),
}));

function renderPage() {
  return render(
    <MemoryRouter>
      <Partners />
    </MemoryRouter>,
  );
}

const box = (label: string) => screen.getByLabelText(label) as HTMLInputElement;
const type = (label: string, value: string) =>
  fireEvent.change(box(label), { target: { value } });
const send = () =>
  fireEvent.click(screen.getByRole("button", { name: /send message/i }));

function fillValid() {
  type("Name *", "  Ada Obi ");
  type("Email *", "ada@obicapital.com ");
  type("Company / organisation", "  ");
  type("This is about *", "partner");
  type("Message *", "  Retail price feed for 40 stores in Lagos.  ");
}

beforeEach(() => {
  inserts.length = 0;
  tracked.length = 0;
  result = Promise.resolve({ error: null });
});

describe("Partners page (behaviour)", () => {
  it("sends one trimmed inquiry, blank company as null, and offers to send another", async () => {
    renderPage();
    fillValid();
    send();

    expect(await screen.findByText("Thank you. Your message is with the team.")).toBeTruthy();
    expect(inserts).toEqual([
      {
        table: "partnership_inquiries",
        name: "Ada Obi",
        email: "ada@obicapital.com",
        company: null,
        interest: "partner",
        message: "Retail price feed for 40 stores in Lagos.",
      },
    ]);
    expect(tracked).toEqual([["partnership_inquiry_submitted", { interest: "partner" }]]);

    fireEvent.click(screen.getByRole("button", { name: "Send another message" }));
    expect(box("Name *").value).toBe("");
    expect(box("This is about *").value).toBe("");
  });

  it("names each missing box, links each message to its box, focuses the first and sends nothing", async () => {
    renderPage();
    type("Email *", "ada@obicapital");
    type("Message *", "Hello");
    send();

    expect(await screen.findByText("Please enter your name")).toBeTruthy();
    expect(screen.getByText("Enter a valid email address")).toBeTruthy();
    expect(screen.getByText("Select what this is about")).toBeTruthy();
    expect(screen.getByText("Tell us a little more (at least 10 characters)")).toBeTruthy();
    expect(screen.getAllByRole("alert")).toHaveLength(4);

    for (const [label, text] of [
      ["Name *", "Please enter your name"],
      ["Email *", "Enter a valid email address"],
      ["This is about *", "Select what this is about"],
    ] as const) {
      const id = box(label).getAttribute("aria-describedby")!;
      expect(document.getElementById(id)?.textContent).toBe(text);
    }
    expect(document.activeElement).toBe(box("Name *"));
    expect(inserts).toHaveLength(0);

    // Filling the name moves the focus target to the next problem.
    type("Name *", "Ada");
    send();
    expect(document.activeElement).toBe(box("Email *"));
    expect(box("Name *").getAttribute("aria-describedby")).toBeNull();
  });

  it("a double tap stores the inquiry once", async () => {
    let release!: (v: { error: null }) => void;
    result = new Promise((r) => (release = r));
    renderPage();
    fillValid();
    const button = screen.getByRole("button", { name: /send message/i });
    fireEvent.submit(button.closest("form")!);
    fireEvent.submit(button.closest("form")!);
    release({ error: null });
    expect(await screen.findByText(/Thank you/)).toBeTruthy();
    expect(inserts).toHaveLength(1);
  });

  it("a refused insert keeps everything typed, and editing clears the failure", async () => {
    result = Promise.resolve({ error: { code: "23514", message: "check" } });
    renderPage();
    fillValid();
    send();

    expect(await screen.findByText(/Something went wrong sending your message/)).toBeTruthy();
    expect(box("Message *").value).toBe("  Retail price feed for 40 stores in Lagos.  ");
    expect(box("This is about *").value).toBe("partner");
    expect(tracked).toHaveLength(0);

    type("Message *", "Retail price feed for 41 stores.");
    expect(screen.queryByText(/Something went wrong/)).toBeNull();
  });

  it("a thrown network error is reported and the button comes back", async () => {
    result = Promise.reject(new Error("Failed to fetch"));
    result.catch(() => undefined);
    renderPage();
    fillValid();
    send();
    expect(await screen.findByText(/Something went wrong/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /send message/i })).toHaveProperty("disabled", false);

    result = Promise.resolve({ error: null });
    send();
    expect(await screen.findByText(/Thank you/)).toBeTruthy();
    expect(inserts).toHaveLength(2);
  });
});
