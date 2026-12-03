<!-- LOVABLE:BEGIN -->

> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.

<!-- LOVABLE:END -->

## Architecture

- Keep Supabase Auth, TanStack server functions, and RLS as the access boundary; authorization roles live in `user_roles`, never the editable `profiles.role` field, so clients cannot grant themselves veterinary access.
- Public (signed-out) availability reads go only through `getPublicAvailability` in `src/lib/availability.functions.ts`, which calls the service-role-only `get_public_availability` RPC; never grant `anon` access to appointment or schedule tables, so no patient data can leak.
- All slot calculations must come from `private.compute_slots`; the signed-in and public availability functions only wrap it, so the two never diverge.
- A slot chosen before sign-in travels only through `src/lib/pending-booking.ts` (browser storage, no personal data, short expiry) and is always re-checked with the authenticated availability call before `book_appointment`, so a stale choice can never be booked.
- Whether the clinic is closed on a day (national holidays, extra closures, open-on-holiday exceptions) comes only from `private.day_closure`, which `private.compute_slots` and the appointment validation trigger both call; holidays are computed, never stored as `schedule_blocks` rows, so yearly dates and exceptions cannot drift or duplicate.
- Day and slot state labels for the public calendar come from `dayStatus`/`slotState` in `src/lib/availability.ts`; components never recompute them, so the calendar and the hours dialog stay consistent.
