import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";
import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { canRevealContacts, responseSchema, sendRequestSchema, snapshotCard } from "./interest-requests";

export const sendInterestRequest = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => sendRequestSchema.parse(v)).handler(async ({ data, context }) => {
  const { data: listing, error: lookupError } = await context.supabase.from("team_listings").select("id,owner_id,status").eq("id", data.listingId).maybeSingle();
  if (lookupError || !listing || listing.status !== "active") throw new Error("This team is no longer accepting requests.");
  if (listing.owner_id === context.userId) throw new Error("You cannot send a request to yourself.");
  const { data: request, error } = await context.supabase.from("interest_requests").insert({ direction: "to_listing", listing_id: listing.id, sender_id: context.userId, recipient_id: listing.owner_id, message: data.message, finder_card_snapshot: snapshotCard(data.card) as Json, status: "pending" }).select("id").single();
  if (error?.code === "23505") throw new Error("You have already sent a request to this team.");
  if (error || !request) throw new Error("Couldn't send your request. Please try again.");
  return request.id;
});
export const respondToRequest = createServerFn({ method: "POST" }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => responseSchema.parse(v)).handler(async ({ data, context }) => {
  const { data: request, error } = await context.supabase.from("interest_requests").update({ status: data.status }).eq("id", data.id).eq("recipient_id", context.userId).eq("status", "pending").select("id,status").maybeSingle();
  if (error || !request) throw new Error("This request has already been answered or is not yours to review.");
  return request;
});
export const getRequestContacts = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).inputValidator((v: unknown) => z.string().uuid().parse(v)).handler(async ({ data: id, context }) => {
  setResponseHeader("Cache-Control", "no-store");
  const { data: request, error } = await context.supabase.from("interest_requests").select("sender_id,recipient_id,status").eq("id", id).maybeSingle();
  if (error || !request || !canRevealContacts(request, context.userId)) throw new Error("Contact details unlock only after acceptance, for the two participants.");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: contacts, error: contactError } = await supabaseAdmin.rpc("get_request_contacts", { _request_id: id, _caller_id: context.userId });
  const contact = contacts?.[0];
  if (contactError || !contact) throw new Error("Couldn't load contact details. Please try again.");
  return contact;
});
export const getMyRequests = createServerFn({ method: "GET" }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  setResponseHeader("Cache-Control", "no-store");
  const { data, error } = await context.supabase.from("interest_requests").select("id,listing_id,sender_id,recipient_id,status,message,finder_card_snapshot,created_at,team_listings(event_name)").or(`sender_id.eq.${context.userId},recipient_id.eq.${context.userId}`).order("created_at", { ascending: false }).limit(100);
  if (error) throw new Error("Couldn't load your requests.");
  return data ?? [];
});
export type InterestRequest = Awaited<ReturnType<typeof getMyRequests>>[number];