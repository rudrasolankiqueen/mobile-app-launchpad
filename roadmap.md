# Phase 2: App shell, landing and static pages
- [x] Build shared sticky navigation, account menu, mobile drawer and footer.
- [x] Build landing, About and draft Privacy pages; add remaining screen placeholders.
- [x] Verify public navigation, direct page loads and desktop/mobile layouts; session-dependent menu actions passed isolated tests.
- [ ] Verify signed-in account menu and sign-out against hosted accounts — blocked: external Supabase has no available authenticated test session.
- [ ] Finalize Privacy before launch — blocked: operator identity, privacy contact, retention and legal details are not supplied.

# Phase 3: Finder Cards
- [x] Finish accessible skill selection, evidence details and save-mode controls.
- [x] Make the shared editor and both card displays available; connect profile editing.
- [x] Test card rules and interactions; verify desktop and phone layouts.
- [ ] Verify authenticated save/edit/delete — blocked: this external Supabase project has no available authenticated test session.

# Phase 4: Team Listings
- [x] Finish create/edit, draft access and post-save profile prompt; fix the editor type error.
- [x] Build public, owner and already-requested listing detail views.
- [x] Build searchable Explore with filters, sorting and pagination; reserve Looking to Join for Phase 7.
- [x] Add full-text index, validation and atomic listing saves; protect draft-only cards and evidence.
- [x] Test listing rules and public empty-state flows, local restoration, sign-in prompts and phone layouts.
- [ ] Verify signed-in posting, editing, closing, profile prompt, populated search/pagination and existing-request views — blocked: external Supabase has no available authenticated test session or published listing data.
- [ ] Review pre-existing database security warning separately — signed-in users can execute a privileged helper; unrelated to Phase 4 migration.

# Phase 5: AI Skill Gap Advisor
- [x] Connect debounced suggestions to create/edit listing, with loading, failure, Add and Dismiss states.
- [x] Keep server-only AI calls, strict output, table-based quotas, daily spending reservations and usage logs.
- [x] Test advisor rules, quotas, usage recording and interactions; verify real suggestions, Add/Dismiss and manual entry on desktop and phone.

# Phase 6: Interest Requests & contact reveal
- [x] Build the request dialog with login gating, saved or custom Finder Card, editable introduction and validation.
- [x] Persist a request-time Finder Card snapshot; prevent self-requests, duplicate requests and repeated responses.
- [x] Add recipient Accept/Decline controls and Pending/Sent states on listing detail and dashboard.
- [x] Reveal both account emails only to request participants after acceptance through a protected server check.
- [x] Verify request, response and contact UI interactions with tests; confirm live RLS and protected contact-function permissions.
- [ ] Run the hosted signed-in end-to-end request flow — blocked: no available test session or active listing in the connected Supabase project.

# Selected security access fixes
- [x] Restrict account profiles to their owners; preserve public Finder Cards.
- [x] Restrict skill catalog visibility to explicitly published entries; keep current choices available.
- [x] Verify public API access and regression tests; update only the two selected findings.