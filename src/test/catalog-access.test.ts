import { describe, expect, it } from "vitest";

// Read-only integration checks against the connected project's public API.
function publicRead(path: string) {
  const url = import.meta.env['VITE_SUPABASE_URL'];
  const key = import.meta.env['VITE_SUPABASE_PUBLISHABLE_KEY'];
  if (!url || !key) throw new Error("The connected Supabase public configuration is required");
  return fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key } });
}

describe("public catalog and private account access", () => {
  it("keeps published skill choices available without sign-in", async () => {
    const response = await publicRead("skills?select=name,is_public&order=name&limit=100");
    expect(response.status).toBe(200);
    const skills: { name: string; is_public: boolean }[] = await response.json();
    expect(skills.length).toBeGreaterThan(0);
    expect(skills.some(s => s.name === "React")).toBe(true);
    expect(skills.every(s => s.is_public === true)).toBe(true);
  }, 15000);
  it("denies anonymous account profile reads", async () => {
    const response = await publicRead("profiles?select=id&limit=1");
    expect([401, 403]).toContain(response.status);
    const error: { code: string } = await response.json();
    expect(error.code).toBe("42501");
  }, 15000);
});