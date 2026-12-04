import { useEffect, useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { LoaderCircle, Plus, RefreshCw, Sparkles, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { suggestSkills } from "@/lib/skill-advisor.functions";
import { ADVISOR_DEBOUNCE_MS, canSuggest, visibleSuggestions, type AdvisorResult } from "@/lib/skill-advisor";

export function SkillAdvisor({ eventName, description, mySkills, skillsNeeded, onChange }: {
  eventName: string; description: string; mySkills: string[]; skillsNeeded: string[]; onChange: (skills: string[]) => void;
}) {
  const suggest = useServerFn(suggestSkills);
  const [result, setResult] = useState<AdvisorResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [dismissed, setDismissed] = useState<string[]>([]);
  const [refresh, setRefresh] = useState(0);
  const current = useRef({ skillsNeeded, suggest });
  current.current = { skillsNeeded, suggest };
  // Needed skills are read at request time; accepting a suggestion never bills another call.
  const inputKey = JSON.stringify({ eventName: eventName.trim(), description: description.trim(), mySkills });
  useEffect(() => {
    let stale = false;
    setResult(null); setDismissed([]); setLoading(false);
    const input = JSON.parse(inputKey) as { eventName: string; description: string; mySkills: string[] };
    if (!canSuggest(input.eventName)) return;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const next = await current.current.suggest({ data: { ...input, skillsNeeded: current.current.skillsNeeded } });
        if (!stale) setResult(next);
      } catch {
        if (!stale) setResult({ status: "unavailable", message: "Suggestions are unavailable right now. You can still add skills yourself." });
      } finally { if (!stale) setLoading(false); }
    }, ADVISOR_DEBOUNCE_MS);
    return () => { stale = true; clearTimeout(timer); };
  }, [inputKey, refresh]);
  const suggestions = result?.status === "ok" ? visibleSuggestions(result.suggestions, [...skillsNeeded, ...mySkills], dismissed) : [];
  return <aside aria-label="AI Skill Gap Advisor" aria-busy={loading} className="border-l-2 border-accent bg-accent-soft p-4 sm:p-5">
    <div className="flex items-center justify-between gap-3"><h3 className="flex items-center gap-2 font-semibold"><Sparkles className="size-4 shrink-0 text-accent" />Skill Gap Advisor</h3>
      <Button type="button" variant="ghost" size="icon" aria-label="Refresh skill suggestions" title="Refresh skill suggestions" disabled={loading || !canSuggest(eventName) || result?.status === "cap_reached" || result?.status === "rate_limited"} onClick={() => setRefresh(n => n + 1)}><RefreshCw className="size-4" /></Button>
    </div>
    <div aria-live="polite" className="mt-3 text-sm">
      {loading ? <p className="flex items-center gap-2 text-muted-foreground"><LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" />Finding missing skills…</p>
        : result && result.status !== "ok" ? <p role="status" className="text-muted-foreground">{result.message}</p>
        : !canSuggest(eventName) ? <p className="text-muted-foreground">Waiting for event details.</p>
        : !result ? <p className="text-muted-foreground">Reviewing event details…</p>
        : !suggestions.length ? <p className="text-muted-foreground">No more suggestions for this team.</p> : null}
    </div>
    {!loading && suggestions.length > 0 && <ul className="mt-2 divide-y divide-border">{suggestions.map(s => <li key={s.skill} className="flex items-start justify-between gap-3 py-3">
      <div className="min-w-0"><p className="break-words text-sm font-semibold">{s.skill}</p><p className="mt-1 break-words text-sm text-muted-foreground">{s.rationale}</p></div>
      <div className="flex shrink-0 gap-1"><Button type="button" size="icon" variant="outline" disabled={skillsNeeded.length >= 15} aria-label={`Add ${s.skill}`} title={`Add ${s.skill}`} onClick={() => onChange([...skillsNeeded, s.skill])}><Plus className="size-4" /></Button><Button type="button" size="icon" variant="ghost" aria-label={`Dismiss ${s.skill}`} title={`Dismiss ${s.skill}`} onClick={() => setDismissed(v => [...v, s.skill])}><X className="size-4" /></Button></div>
    </li>)}</ul>}
  </aside>;
}