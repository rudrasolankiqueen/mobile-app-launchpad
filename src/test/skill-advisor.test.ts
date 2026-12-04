import { describe, expect, it } from "vitest";
import { advisorInputSchema, canSuggest, normalizeSuggestions, visibleSuggestions } from "@/lib/skill-advisor";

describe("skill advisor rules", () => {
  it("requires three trimmed event characters", () => {
    expect(canSuggest(" ab ")).toBe(false);
    expect(canSuggest(" abc ")).toBe(true);
    expect(advisorInputSchema.safeParse({ eventName: "ab" }).success).toBe(false);
  });
  it("returns concrete skill and rationale pairs and excludes existing skills", () => {
    expect(normalizeSuggestions(JSON.stringify({ suggestions: [{ skill: "react", rationale: "Build the app." }, { skill: "python", rationale: "Analyze results." }, { skill: "PYTHON", rationale: "Duplicate." }] }), ["React"], ["Python"])).toEqual([{ skill: "Python", rationale: "Analyze results." }]);
  });
  it("rejects invalid output instead of breaking the form", () => {
    expect(normalizeSuggestions("not json", [])).toBeNull();
    expect(normalizeSuggestions('{"suggestions":[{"skill":"React"}]}', [])).toBeNull();
  });
  it("hides accepted and dismissed skills", () => {
    expect(visibleSuggestions([{ skill: "React", rationale: "UI" }, { skill: "Python", rationale: "Data" }, { skill: "Design", rationale: "UX" }], ["react"], ["python"])).toEqual([{ skill: "Design", rationale: "UX" }]);
  });
});