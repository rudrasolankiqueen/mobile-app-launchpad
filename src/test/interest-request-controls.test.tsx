import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { FinderCardValue } from "@/lib/finder-card";
import { InterestRequestModal } from "@/components/teamfit/InterestRequestModal";
import { RequestItem } from "@/components/teamfit/RequestItem";

const mocks = vi.hoisted(() => ({
  send: vi.fn(),
  respond: vi.fn(),
  contacts: vi.fn(),
  fetchSaved: vi.fn(),
  requireAuth: vi.fn(),
  toastSuccess: vi.fn(),
  user: null as { id: string } | null,
}));

vi.mock("@tanstack/react-start", () => ({
  useServerFn: (fn: string) => ({
    sendInterestRequest: mocks.send,
    respondToRequest: mocks.respond,
    getRequestContacts: mocks.contacts,
  })[fn],
}));
vi.mock("@/lib/interest-requests.functions", () => ({
  sendInterestRequest: "sendInterestRequest",
  respondToRequest: "respondToRequest",
  getRequestContacts: "getRequestContacts",
}));
vi.mock("@/lib/auth", () => ({
  useAuth: () => ({ user: mocks.user, requireAuth: mocks.requireAuth }),
}));
vi.mock("@/lib/finder-card", async (importOriginal) => ({
  ...await importOriginal<typeof import("@/lib/finder-card")>(),
  emptyFinderCard: { displayName: "", college: "", personalNote: "", skills: [] },
  fetchSavedFinderCard: mocks.fetchSaved,
}));
vi.mock("@/components/finder-card/FinderCardForm", () => ({
  FinderCardForm: ({ value, onChange }: { value: FinderCardValue; onChange: (value: FinderCardValue) => void }) => (
    <div>
      <label>Display name<input aria-label="Finder card name" value={value.displayName} onChange={(event) => onChange({ ...value, displayName: event.target.value })} /></label>
      <label>Skill<input aria-label="Finder card skill" value={value.skills[0]?.name ?? ""} onChange={(event) => onChange({ ...value, skills: [{ name: event.target.value, evidence: "", evidenceUrl: "" }] })} /></label>
    </div>
  ),
}));
vi.mock("@/components/finder-card/FinderCardDisplay", () => ({
  FinderCardDisplay: ({ card }: { card: FinderCardValue }) => <div data-testid="finder-card-preview">{card.displayName}</div>,
}));
vi.mock("sonner", () => ({ toast: { success: mocks.toastSuccess, error: vi.fn() } }));

const listingId = "00000000-0000-4000-8000-000000000001";
const card: FinderCardValue = {
  displayName: "Ari Student",
  college: "North College",
  personalNote: "Prefer async",
  skills: [{ name: "React", evidence: "Campus app", evidenceUrl: "https://example.com/app" }],
};

function renderWithQueryClient(ui: React.ReactNode) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={client}>{ui}</QueryClientProvider>);
}

beforeEach(() => {
  mocks.send.mockReset().mockResolvedValue("request-id");
  mocks.respond.mockReset().mockResolvedValue({ id: "request-id", status: "accepted" });
  mocks.contacts.mockReset().mockResolvedValue({ sender_email: "student@example.edu", recipient_email: "organizer@example.edu" });
  mocks.fetchSaved.mockReset().mockResolvedValue(null);
  mocks.requireAuth.mockReset().mockReturnValue(true);
  mocks.toastSuccess.mockReset();
  mocks.user = { id: "student-1" };
});

afterEach(cleanup);

describe("interest request controls", () => {
  it("loads a saved card preview and sends the editable message with the request", async () => {
    mocks.fetchSaved.mockResolvedValue(card);
    const onOpenChange = vi.fn();
    renderWithQueryClient(<InterestRequestModal listingId={listingId} eventName="Campus Hackathon" open onOpenChange={onOpenChange} />);

    expect(await screen.findByTestId("finder-card-preview")).toHaveTextContent("Ari Student");
    const message = screen.getByLabelText("Message");
    expect(message).toHaveValue("Hi! I'd love to join your team for Campus Hackathon. Here's what I can bring to the project.");
    fireEvent.change(message, { target: { value: "I can build the React interface." } });
    fireEvent.click(screen.getByRole("button", { name: "Send request" }));

    await waitFor(() => expect(mocks.send).toHaveBeenCalledWith({ data: { listingId, card, message: "I can build the React interface." } }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Request sent — Pending");
  });

  it("holds sending behind the login callback and validates the Finder Card", async () => {
    mocks.user = null;
    let afterLogin: (() => void) | undefined;
    mocks.requireAuth.mockImplementation((_reason: string, callback?: () => void) => {
      afterLogin = callback;
      return false;
    });
    renderWithQueryClient(<InterestRequestModal listingId={listingId} eventName="Campus Hackathon" open onOpenChange={vi.fn()} />);

    fireEvent.click(screen.getByRole("button", { name: "Send request" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Add your display name");
    expect(mocks.requireAuth).not.toHaveBeenCalled();
    expect(mocks.send).not.toHaveBeenCalled();

    fireEvent.change(screen.getByLabelText("Finder card name"), { target: { value: "Ari Student" } });
    fireEvent.change(screen.getByLabelText("Finder card skill"), { target: { value: "React" } });
    fireEvent.click(screen.getByRole("button", { name: "Send request" }));

    expect(mocks.requireAuth).toHaveBeenCalledWith("interest", expect.any(Function));
    expect(mocks.send).not.toHaveBeenCalled();
    await act(async () => { afterLogin?.(); });
    await waitFor(() => expect(mocks.send).toHaveBeenCalledTimes(1));
  });

  it("lets only the recipient accept a pending request and asks before sharing contacts", async () => {
    const request = {
      id: "request-id",
      sender_id: "student-1",
      recipient_id: "organizer-1",
      status: "pending",
      message: "I can help with React.",
      finder_card_snapshot: card,
      created_at: "2026-12-06T00:00:00.000Z",
    };
    mocks.user = { id: "organizer-1" };
    renderWithQueryClient(<RequestItem request={request} />);

    expect(screen.getByText("pending")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(await screen.findByText("Accept this request?")).toBeInTheDocument();
    expect(screen.queryByText("Contact details")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept & share contacts" }));

    await waitFor(() => expect(mocks.respond).toHaveBeenCalledWith({ data: { id: "request-id", status: "accepted" } }));
  });

  it("lets the recipient decline a pending request without loading contacts", async () => {
    const request = {
      id: "request-id",
      sender_id: "student-1",
      recipient_id: "organizer-1",
      status: "pending",
      message: "I can help with React.",
      finder_card_snapshot: card,
      created_at: "2026-12-06T00:00:00.000Z",
    };
    mocks.user = { id: "organizer-1" };
    renderWithQueryClient(<RequestItem request={request} />);

    expect(screen.getByText("pending")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Decline" }));
    expect(await screen.findByText("Decline this request?")).toBeInTheDocument();
    expect(screen.queryByText("Contact details")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Decline request" }));

    await waitFor(() => expect(mocks.respond).toHaveBeenCalledWith({ data: { id: "request-id", status: "declined" } }));
    expect(mocks.contacts).not.toHaveBeenCalled();
  });

  it("loads contact emails only when an accepted request is displayed", async () => {
    const request = {
      id: "request-id",
      sender_id: "student-1",
      recipient_id: "organizer-1",
      status: "accepted",
      message: "I can help with React.",
      finder_card_snapshot: card,
      created_at: "2026-12-06T00:00:00.000Z",
    };
    mocks.user = { id: "student-1" };
    renderWithQueryClient(<RequestItem request={request} />);

    expect(await screen.findByText("Contact details")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: "student@example.edu" })).toHaveAttribute("href", "mailto:student@example.edu");
    expect(screen.getByRole("link", { name: "organizer@example.edu" })).toHaveAttribute("href", "mailto:organizer@example.edu");
    expect(mocks.contacts).toHaveBeenCalledWith({ data: "request-id" });
  });
});