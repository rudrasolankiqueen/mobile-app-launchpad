import { beforeEach, describe, expect, it, vi } from "vitest";

const { rpc, generate, update, eq } = vi.hoisted(() => ({ rpc: vi.fn(), generate: vi.fn(), update: vi.fn(), eq: vi.fn() }));
vi.mock("@lovable.dev/ai-gateway", () => ({ generateResponse: generate, GatewayError: class extends Error {} }));
vi.mock("@/integrations/supabase/client.server", () => ({ supabaseAdmin: {
  rpc,
  from: (table: string) => table === "skills" ? { select: () => ({ eq: () => ({ order: async () => ({ data: [{ name: "Python" }] }) }) }) } : { update },
} }));
import { advisorLimits, creditsFor, runSkillAdvisor } from "@/lib/skill-advisor.server";
const input = { eventName: "Hackathon", description: "A campus app", mySkills: ["React"], skillsNeeded: [] };
beforeEach(() => {
  vi.clearAllMocks();
  rpc.mockResolvedValue({ data: "reserved-id", error: null });
  eq.mockResolvedValue({ error: null }); update.mockReturnValue({ eq });
  generate.mockResolvedValue({ usage: { input_tokens: 100, output_tokens: 200 }, status: "completed", output: [{ type: "message", content: [{ type: "output_text", text: '{"suggestions":[{"skill":"Python","rationale":"Analyze the data."}]}' }] }] });
});
describe("advisor server controls", () => {
  it("uses the existing 25-credit daily cap and 30/10 hourly defaults", () => {
    expect(advisorLimits()).toEqual({ dailyCapCredits: 25, signedInPerHour: 30, signedOutPerHour: 10 });
  });
  it("claims the signed-in allowance before inference and records actual usage", async () => {
    expect(await runSkillAdvisor(input, { userId: "student-id", ip: "127.0.0.1" })).toEqual({ status: "ok", suggestions: [{ skill: "Python", rationale: "Analyze the data." }] });
    expect(rpc).toHaveBeenCalledWith("claim_ai_request", expect.objectContaining({ _bucket: "user:student-id", _user_id: "student-id", _limit: 30, _window_seconds: 3600, _daily_cap_credits: 25 }));
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ status: "success", input_tokens: 100, output_tokens: 200, cost_credits: 0.044 }));
    expect(eq).toHaveBeenCalledWith("id", "reserved-id");
  });
  it("limits signed-out callers by hashed IP without storing the address", async () => {
    await runSkillAdvisor(input, { userId: null, ip: "127.0.0.1" });
    expect(rpc).toHaveBeenCalledWith("claim_ai_request", expect.objectContaining({ _user_id: null, _limit: 10, _ip_hash: expect.stringMatching(/^[a-f0-9]{32}$/), _bucket: expect.stringMatching(/^ip:[a-f0-9]{32}$/) }));
  });
  it.each(["rate_limited", "cap_reached"])("never runs inference when the database returns %s", async status => {
    rpc.mockResolvedValue({ data: status, error: null });
    expect((await runSkillAdvisor(input, { userId: "student-id", ip: "127.0.0.1" })).status).toBe(status);
    expect(generate).not.toHaveBeenCalled();
  });
  it("calculates costs using the current model’s token prices", () => {
    expect(creditsFor(1000, 1000)).toBe(0.24);
  });
});