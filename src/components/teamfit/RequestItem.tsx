import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Check, X, Mail, Clock } from "lucide-react";
import { toast } from "sonner";
import type { Json } from "@/integrations/supabase/types";
import { useAuth } from "@/lib/auth";
import { canRespondToRequest, requestCardSchema } from "@/lib/interest-requests";
import { getRequestContacts, respondToRequest } from "@/lib/interest-requests.functions";
import { FinderCardDisplay } from "@/components/finder-card/FinderCardDisplay";
import { Button } from "@/components/ui/button";
import { Modal } from "./Modal";

export function RequestItem({ request }: { request: { id: string; sender_id: string; recipient_id?: string; status: string; message: string | null; finder_card_snapshot: Json | null; created_at: string } }) {
  const { user } = useAuth();
  const cache = useQueryClient();
  const respond = useServerFn(respondToRequest);
  const readContacts = useServerFn(getRequestContacts);
  const [full, setFull] = useState(false);
  const [decision, setDecision] = useState<"accepted" | "declined" | null>(null);
  const parsed = requestCardSchema.safeParse(request.finder_card_snapshot);
  const canRespond = Boolean(user && request.recipient_id && canRespondToRequest({ recipient_id: request.recipient_id, status: request.status }, user.id));
  const contacts = useQuery({ queryKey: ["request-contacts", request.id, user?.id], queryFn: () => readContacts({ data: request.id }), enabled: Boolean(user) && request.status === "accepted", retry: false, gcTime: 0 });
  const mutation = useMutation({ mutationFn: (status: "accepted" | "declined") => respond({ data: { id: request.id, status } }), onSuccess: async () => { setDecision(null); await cache.invalidateQueries({ queryKey: ["listing-session"] }); await cache.invalidateQueries({ queryKey: ["my-requests"] }); toast.success("Request updated"); }, onError: e => toast.error(e instanceof Error ? e.message : "Couldn't respond.") });
  return <article className="min-w-0 space-y-3 border-b py-5">
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold">{parsed.success ? parsed.data.displayName : "Student request"}</p><span className="flex items-center gap-1.5 text-sm font-medium capitalize text-muted-foreground">{request.status === "accepted" ? <Check className="size-4 text-success" /> : request.status === "declined" ? <X className="size-4" /> : <Clock className="size-4" />}{request.status}</span></div>
    <p className="whitespace-pre-wrap break-words text-sm">{request.message}</p>
    <p className="text-xs text-muted-foreground">{request.created_at.slice(0, 10)}</p>
    <div className="flex flex-wrap gap-2">{parsed.success && <Button size="sm" variant="outline" onClick={() => setFull(!full)}>{full ? "Hide Finder Card" : "View full Finder Card"}</Button>}{canRespond && <><Button size="sm" disabled={mutation.isPending} onClick={() => setDecision("accepted")}><Check className="size-4" />Accept</Button><Button size="sm" variant="outline" disabled={mutation.isPending} onClick={() => setDecision("declined")}><X className="size-4" />Decline</Button><span className="self-center text-xs text-muted-foreground">Pending until you respond</span></>}</div>
    {full && parsed.success && <FinderCardDisplay card={parsed.data} />}
    {request.status === "accepted" && <div className="border-l-2 border-accent pl-3"><p className="mb-2 flex items-center gap-2 text-sm font-semibold"><Mail className="size-4" />Contact details</p>{contacts.isPending ? <p className="text-sm">Loading contacts…</p> : contacts.isError ? <p role="alert" className="text-sm">Couldn't load contacts. <Button variant="link" size="sm" onClick={() => contacts.refetch()}>Retry</Button></p> : contacts.data && <div className="space-y-1 text-sm"><p>Student: <a className="break-all text-primary underline" href={`mailto:${contacts.data.sender_email}`}>{contacts.data.sender_email}</a></p><p>Organizer: <a className="break-all text-primary underline" href={`mailto:${contacts.data.recipient_email}`}>{contacts.data.recipient_email}</a></p></div>}</div>}
    <Modal open={decision !== null} onOpenChange={v => { if (!v && !mutation.isPending) setDecision(null); }} title={decision === "accepted" ? "Accept this request?" : "Decline this request?"} description={decision === "accepted" ? "Both of you will receive each other's account email. This decision is final." : "The student will see Declined. This decision is final."} footer={<><Button variant="outline" disabled={mutation.isPending} onClick={() => setDecision(null)}>Cancel</Button><Button disabled={mutation.isPending} onClick={() => { if (decision) mutation.mutate(decision); }}>{mutation.isPending ? "Saving…" : decision === "accepted" ? "Accept & share contacts" : "Decline request"}</Button></>} />
  </article>;
}