// The Supabase client does not read sign-in codes from the address by itself
// (detectSessionInUrl is off), so every page an email or Google link opens must
// exchange its code here.
import { supabase } from "@/integrations/supabase/client";
import { writeActivity } from "@/lib/activity";

const EMAIL_LINK_TYPES = ["recovery", "signup", "invite", "magiclink", "email_change", "email"] as const;
type EmailLinkType = (typeof EMAIL_LINK_TYPES)[number];

function isEmailLinkType(value: string | null): value is EmailLinkType {
  return EMAIL_LINK_TYPES.some((type) => type === value);
}

export type LinkResult = { status: "signed-in" } | { status: "no-link" } | { status: "failed"; message: string };

/** Codes work once, so React running an effect twice must share a single exchange. */
const inFlight = new Map<string, Promise<LinkResult>>();

export function completeAuthLink(href: string): Promise<LinkResult> {
  const existing = inFlight.get(href);
  if (existing) return existing;
  const attempt = exchange(new URL(href));
  inFlight.set(href, attempt);
  return attempt;
}

async function exchange(url: URL): Promise<LinkResult> {
  // Supabase reports expired links in the query or after the #.
  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
  const read = (name: string) => url.searchParams.get(name) ?? hash.get(name);

  if (read("error")) {
    return { status: "failed", message: read("error_description") || "This link could not be used." };
  }

  const code = url.searchParams.get("code");
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type");

  try {
    if (code || tokenHash) {
      // A new sign-in must not inherit an old idle time and be signed out at once.
      // Someone already signed in gets no extra time from opening a link.
      const { data } = await supabase.auth.getSession();
      if (!data.session) writeActivity(Date.now());
    }
    if (tokenHash && isEmailLinkType(type)) {
      const { data, error } = await supabase.auth.verifyOtp({ token_hash: tokenHash, type });
      if (error) return { status: "failed", message: error.message };
      if (data.session) return { status: "signed-in" };
    } else if (code) {
      const { data, error } = await supabase.auth.exchangeCodeForSession(code);
      if (error) return { status: "failed", message: error.message };
      if (data.session) return { status: "signed-in" };
    } else {
      return { status: "no-link" };
    }
  } catch (error) {
    return { status: "failed", message: error instanceof Error ? error.message : "This link could not be used." };
  }
  return { status: "failed", message: "This link did not sign you in." };
}
