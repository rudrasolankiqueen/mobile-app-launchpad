import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/teamfit/EmptyState";
import { useAuth } from "@/lib/auth";
import { queryOptions, useSuspenseQuery } from "@tanstack/react-query";
import { getMyRequests } from "@/lib/interest-requests.functions";
import { RequestItem } from "@/components/teamfit/RequestItem";

const requestsOptions = queryOptions({ queryKey: ["my-requests"], queryFn: () => getMyRequests() });

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title: "Dashboard — TeamFit" },
      { name: "description", content: "Your listings, requests and Finder Card." },
      { property: "og:title", content: "Dashboard — TeamFit" },
      { property: "og:description", content: "Your listings, requests and Finder Card." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Dashboard,
  loader: ({ context }) => context.queryClient.ensureQueryData(requestsOptions),
});

function Dashboard() {
  const { user, signOut } = useAuth();
  const { data: requests } = useSuspenseQuery(requestsOptions);
  const received = requests.filter(r => r.recipient_id === user?.id);
  const sent = requests.filter(r => r.sender_id === user?.id);
  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-12">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Welcome back 👋</h1>
          <p className="text-sm text-muted-foreground">{user?.email}</p>
        </div>
        <Button variant="outline" onClick={signOut}>Log out</Button>
      </div>
      <Button asChild><Link to="/listings">Your listings & drafts</Link></Button>
      <section className="border-t pt-6"><h2 className="text-xl font-semibold">Requests received</h2>{received.length ? <ul className="mt-2 divide-y">{received.map(r => <li key={r.id} className="py-1"><RequestItem request={r} /></li>)}</ul> : <EmptyState title="No requests received" description="Requests from students will appear here." />}</section>
      <section className="border-t pt-6"><h2 className="text-xl font-semibold">Requests sent</h2>{sent.length ? <ul className="mt-2 divide-y">{sent.map(r => <li key={r.id} className="py-1"><div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-sm"><span className="font-medium">{r.team_listings?.event_name ?? "Team listing"}</span>{r.listing_id && <Button asChild size="sm" variant="outline"><Link to="/listing/$id" params={{ id: r.listing_id }}>View team</Link></Button>}</div><RequestItem request={r} /></li>)}</ul> : <EmptyState title="No requests sent" description="Explore teams to find your next project." action={<Button asChild><Link to="/explore">Explore teams</Link></Button>} />}</section>
      <Button asChild><Link to="/profile/edit">Edit your Finder Card</Link></Button>
    </main>
  );
}
