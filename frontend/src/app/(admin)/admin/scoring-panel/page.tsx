import { redirect } from "next/navigation";
import { requireActor } from "@/server/auth/session";
import { listEventsForAdmin } from "@/server/services/eventService";

export const instant = false;

/**
 * Admin Dashboard → Scoring Panel → Events → Matches.
 * Redirects directly to the active/latest event's Matches view (with event switching available there).
 */
export default async function AdminScoringPanelRedirectPage() {
  const actor = await requireActor("ADMIN");
  const events = await listEventsForAdmin(actor);
  if (events.length === 0) {
    redirect("/admin/events");
  }
  const preferred =
    events.find((e) => e.status === "REGISTRATION_OPEN" || e.status === "REGISTRATION_CLOSED") ?? events[0];
  redirect(`/admin/events/${String(preferred._id)}/matches`);
}
