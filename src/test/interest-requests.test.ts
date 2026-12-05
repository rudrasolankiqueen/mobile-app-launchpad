import { describe, expect, it } from "vitest";
import { canRespondToRequest, canRevealContacts, requestCardSchema, sendRequestSchema, snapshotCard, validateRequestTarget } from "@/lib/interest-requests";

const card = { displayName: "Rudra S.", college: "IIT Bombay", personalNote: "Prefer async", skills: [{ name: "React", evidence: "Campus app", evidenceUrl: "github.com/rudra/app" }] };

describe("interest request rules", () => {
  it("requires a complete card and non-empty message before sending", () => {
    const valid = { listingId: "00000000-0000-4000-8000-000000000001", card, message: "I'd like to join." };
    expect(sendRequestSchema.safeParse(valid).success).toBe(true);
    expect(sendRequestSchema.safeParse({ ...valid, message: " " }).success).toBe(false);
    expect(requestCardSchema.safeParse({ ...card, skills: [] }).success).toBe(false);
  });
  it("preserves a safe copy of the exact card sent", () => {
    const snapshot = snapshotCard(card);
    expect(snapshot).toEqual({ ...card, skills: [{ ...card.skills[0], evidenceUrl: "https://github.com/rudra/app" }] });
    expect(snapshot).not.toBe(card);
  });
  it("blocks self-requests and requests to closed listings", () => {
    expect(() => validateRequestTarget("student-1", "student-1", "active")).toThrow("You cannot send a request to yourself.");
    expect(() => validateRequestTarget("student-1", "owner-1", "closed")).toThrow("This team is no longer accepting requests.");
    expect(() => validateRequestTarget("student-1", "owner-1", "active")).not.toThrow();
  });
  it("allows only the recipient to respond while a request is pending", () => {
    expect(canRespondToRequest({ recipient_id: "owner-1", status: "pending" }, "owner-1")).toBe(true);
    expect(canRespondToRequest({ recipient_id: "owner-1", status: "pending" }, "student-1")).toBe(false);
    expect(canRespondToRequest({ recipient_id: "owner-1", status: "accepted" }, "owner-1")).toBe(false);
  });
  it("reveals contacts only to either participant after acceptance", () => {
    const accepted = { sender_id: "student-1", recipient_id: "owner-1", status: "accepted" };
    expect(canRevealContacts(accepted, "student-1")).toBe(true);
    expect(canRevealContacts(accepted, "owner-1")).toBe(true);
    expect(canRevealContacts(accepted, "stranger-1")).toBe(false);
    expect(canRevealContacts({ ...accepted, status: "pending" }, "student-1")).toBe(false);
  });
});