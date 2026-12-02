/**
 * "Email me this summary" for a visitor who cannot export yet.
 *
 * The recipient is always the signed-in account's own address, never a value
 * typed into the page, and the email is sent by a server-side lookup of the lead
 * row. The browser creates the row and asks for it to be sent; it cannot choose
 * who receives it or what it says.
 */
import {
  getFunctionErrorMessage,
  getSupabase,
  isSupabaseConfigured,
} from "@/lib/supabase-lazy";

export interface DocumentLeadInput {
  documentId: string;
  documentTitle: string;
  /** The figures the visitor is looking at, in plain text. */
  lines: string[];
}

export type DocumentLeadResult = { ok: true } | { ok: false; error: string };

const MAX_LINES = 40;

export async function requestDocumentEmail(
  input: DocumentLeadInput,
): Promise<DocumentLeadResult> {
  if (!isSupabaseConfigured)
    return { ok: false, error: "Email is not configured." };
  if (input.lines.length === 0)
    return { ok: false, error: "There is nothing to send yet." };

  try {
    const supabase = await getSupabase();
    const { data: auth } = await supabase.auth.getUser();
    const user = auth?.user;
    if (!user?.email)
      return {
        ok: false,
        error: "Sign in with an email address to get a copy.",
      };

    const { data: lead, error } = await supabase
      .from("document_leads")
      .insert({
        user_id: user.id,
        email: user.email,
        document_id: input.documentId,
        document_title: input.documentTitle,
        summary: { lines: input.lines.slice(0, MAX_LINES) },
      })
      .select("id")
      .single();
    if (error || !lead?.id)
      return { ok: false, error: await getFunctionErrorMessage(error) };

    const { data, error: fnError } = await supabase.functions.invoke(
      "send-email",
      { body: { type: "document_lead", id: lead.id } },
    );
    if (fnError)
      return { ok: false, error: await getFunctionErrorMessage(fnError) };
    const payload = (data ?? {}) as { sent?: boolean; reason?: string };
    if (payload.sent) return { ok: true };
    return {
      ok: false,
      error:
        payload.reason === "already_sent"
          ? "This summary was already emailed to you."
          : "We could not send the email just now.",
    };
  } catch (err) {
    return { ok: false, error: await getFunctionErrorMessage(err) };
  }
}
