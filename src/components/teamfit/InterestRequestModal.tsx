import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { FinderCardForm } from "@/components/finder-card/FinderCardForm";
import { FinderCardDisplay } from "@/components/finder-card/FinderCardDisplay";
import { emptyFinderCard, fetchSavedFinderCard, type FinderCardValue } from "@/lib/finder-card";
import { useAuth } from "@/lib/auth";
import { prefilledMessage, sendRequestSchema } from "@/lib/interest-requests";
import { sendInterestRequest } from "@/lib/interest-requests.functions";

export function InterestRequestModal({ listingId, eventName, open, onOpenChange }: { listingId: string; eventName: string; open: boolean; onOpenChange: (v: boolean) => void }) {
  const { user, requireAuth } = useAuth();
  const [card, setCard] = useState<FinderCardValue>(emptyFinderCard);
  const [message, setMessage] = useState(() => prefilledMessage(eventName));
  const [preview, setPreview] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const cache = useQueryClient();
  const send = useServerFn(sendInterestRequest);
  const saved = useQuery({ queryKey: ["request-saved-card", user?.id], queryFn: () => user ? fetchSavedFinderCard(user.id) : null, enabled: open && Boolean(user), retry: false });
  useEffect(() => {
    if (!open) return;
    setCard(emptyFinderCard);
    setMessage(prefilledMessage(eventName));
    setPreview(false);
    setDirty(false);
    setError("");
  }, [open, listingId, eventName]);
  useEffect(() => { if (saved.data && !dirty) { setCard(saved.data); setPreview(true); } }, [saved.data, dirty]);
  const mutation = useMutation({ mutationFn: () => send({ data: { listingId, card, message } }), onSuccess: async () => { await cache.invalidateQueries({ queryKey: ["listing-session", listingId] }); await cache.invalidateQueries({ queryKey: ["my-requests"] }); onOpenChange(false); toast.success("Request sent — Pending"); }, onError: e => { setError(e instanceof Error ? e.message : "Couldn't send your request."); void cache.invalidateQueries({ queryKey: ["listing-session", listingId] }); } });
  function submit() {
    const parsed = sendRequestSchema.safeParse({ listingId, card, message });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Check your card and message."); return; }
    setError("");
    if (requireAuth("interest", () => mutation.mutate())) mutation.mutate();
  }
  return <Dialog open={open} onOpenChange={v => { if (!mutation.isPending) onOpenChange(v); }}><DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg sm:max-w-xl"><DialogHeader><DialogTitle>Join {eventName}</DialogTitle><DialogDescription>Send your Finder Card to the organizer.</DialogDescription></DialogHeader>
    <div className="space-y-5">
      {saved.isPending && user && <p className="text-sm text-muted-foreground">Checking your saved card…</p>}
      {saved.isError && <p className="text-sm text-muted-foreground">Couldn't load your saved card. You can fill one in below.</p>}
      <div className="flex items-center justify-between gap-3"><h2 className="font-semibold">Your Finder Card</h2><Button variant="outline" size="sm" onClick={() => setPreview(!preview)}>{preview ? "Edit card" : "Preview card"}</Button></div>
      {preview ? <FinderCardDisplay card={card} /> : <FinderCardForm value={card} onChange={v => { setDirty(true); setCard(v); }} />}
      <div className="space-y-2"><Label htmlFor="request-message">Message</Label><Textarea id="request-message" value={message} onChange={e => setMessage(e.target.value)} maxLength={1500} rows={4} /></div>
      <p className="text-xs text-muted-foreground">Your account email is shared with the organizer only if they accept. This card won't replace your saved profile.</p>
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <div className="flex justify-end gap-3"><Button variant="outline" disabled={mutation.isPending} onClick={() => onOpenChange(false)}>Cancel</Button><Button disabled={mutation.isPending || Boolean(user && saved.isPending)} onClick={submit}>{mutation.isPending ? "Sending…" : "Send request"}</Button></div>
    </div>
  </DialogContent></Dialog>;
}