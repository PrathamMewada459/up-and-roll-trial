import { redirect } from "next/navigation";

export const instant = false;

/** Separate Judge Panel workflow has been consolidated into Admin Scoring Panel. */
export default function RemovedJudgePage() {
  redirect("/admin/scoring-panel");
}
