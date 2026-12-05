import { z } from "zod";
import { safeUrl } from "./finder-card";

export const requestCardSchema = z.object({
  displayName: z.string().trim().min(1, "Add your display name").max(60),
  college: z.string().trim().max(100), personalNote: z.string().trim().max(300),
  skills: z.array(z.object({ name: z.string().trim().min(1).max(40), evidence: z.string().trim().max(200), evidenceUrl: z.string().trim().max(300).refine(v => !v || safeUrl(v) !== null, "Use a valid web address") })).min(1, "Add at least one skill").max(15),
});
export const sendRequestSchema = z.object({ listingId: z.string().uuid(), message: z.string().trim().min(1, "Add a message").max(1500), card: requestCardSchema });
export const responseSchema = z.object({ id: z.string().uuid(), status: z.enum(["accepted", "declined"]) });
export function prefilledMessage(event: string) { return `Hi! I'd love to join your team for ${event}. Here's what I can bring to the project.`; }
export function snapshotCard(card: unknown) {
  const v = requestCardSchema.parse(card);
  return { ...v, skills: v.skills.map(s => ({ ...s, evidenceUrl: safeUrl(s.evidenceUrl) ?? "" })) };
}
export function canRevealContacts(request: { sender_id: string; recipient_id: string; status: string }, userId: string) {
  return request.status === "accepted" && (request.sender_id === userId || request.recipient_id === userId);
}
export function canRespondToRequest(request: { recipient_id: string; status: string }, userId: string) {
  return request.status === "pending" && request.recipient_id === userId;
}
export function validateRequestTarget(senderId: string, recipientId: string, status: string) {
  if (status !== "active") throw new Error("This team is no longer accepting requests.");
  if (senderId === recipientId) throw new Error("You cannot send a request to yourself.");
}