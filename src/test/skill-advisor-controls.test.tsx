import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { SkillAdvisor } from "@/components/teamfit/SkillAdvisor";

const { call } = vi.hoisted(() => ({ call: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: () => call }));
vi.mock("@/lib/skill-advisor.functions", () => ({ suggestSkills: vi.fn() }));
afterEach(() => { cleanup(); vi.useRealTimers(); call.mockReset(); });
function Panel({ name = "Hackathon" }: { name?: string }) {
  const [skills, setSkills] = useState<string[]>([]);
  return <><SkillAdvisor eventName={name} description="Build a campus app" mySkills={["React"]} skillsNeeded={skills} onChange={setSkills} /><output aria-label="Needed skills">{skills.join(",")}</output></>;
}
async function tick(ms: number) { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); }
describe("advisor interactions", () => {
  it("debounces changes and waits for three characters", async () => {
    vi.useFakeTimers(); call.mockResolvedValue({ status: "ok", suggestions: [] });
    const { rerender } = render(<Panel name="ab" />);
    await tick(2000); expect(call).not.toHaveBeenCalled();
    rerender(<Panel name="abc" />); await tick(1100); expect(call).not.toHaveBeenCalled();
    rerender(<Panel name="abcd" />); await tick(1199); expect(call).not.toHaveBeenCalled();
    await tick(1); expect(call).toHaveBeenCalledTimes(1);
    expect(call).toHaveBeenCalledWith({ data: { eventName: "abcd", description: "Build a campus app", mySkills: ["React"], skillsNeeded: [] } });
  });
  it("adds and dismisses without charging another request", async () => {
    vi.useFakeTimers(); call.mockResolvedValue({ status: "ok", suggestions: [{ skill: "Python", rationale: "Analyze data." }, { skill: "Design", rationale: "Plan the UI." }] });
    render(<Panel />); await tick(1200);
    fireEvent.click(screen.getByRole("button", { name: "Add Python" }));
    expect(screen.getByLabelText("Needed skills")).toHaveTextContent("Python");
    expect(screen.queryByRole("button", { name: "Add Python" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss Design" }));
    expect(screen.queryByRole("button", { name: "Add Design" })).not.toBeInTheDocument();
    await tick(5000); expect(call).toHaveBeenCalledTimes(1);
  });
  it("keeps manual changes available after failure", async () => {
    vi.useFakeTimers(); call.mockRejectedValue(new Error("offline"));
    const change = vi.fn();
    render(<><SkillAdvisor eventName="Hackathon" description="" mySkills={[]} skillsNeeded={[]} onChange={change} /><input aria-label="Manual skill" onChange={e => change([e.target.value])} /></>);
    await tick(1200);
    fireEvent.change(screen.getByLabelText("Manual skill"), { target: { value: "Robotics" } });
    expect(change).toHaveBeenCalledWith(["Robotics"]);
    expect(screen.getByRole("complementary")).toHaveAttribute("aria-busy", "false");
  });
  it("ignores a response for outdated event details", async () => {
    vi.useFakeTimers(); let finish: ((value: unknown) => void) | undefined;
    call.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; })).mockResolvedValue({ status: "ok", suggestions: [{ skill: "Research", rationale: "Study the topic." }] });
    const { rerender } = render(<Panel name="Hackathon" />); await tick(1200);
    rerender(<Panel name="Research project" />);
    await act(async () => { finish?.({ status: "ok", suggestions: [{ skill: "Python", rationale: "Old event." }] }); });
    await tick(1200);
    expect(screen.queryByRole("button", { name: "Add Python" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add Research" })).toBeInTheDocument();
  });
});