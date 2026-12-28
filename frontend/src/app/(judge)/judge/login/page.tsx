import { redirect } from "next/navigation";

export const instant = false;

/** Separate Judge Panel login has been consolidated into Admin Scoring Panel. */
export default function RemovedJudgeLoginPage() {
  redirect("/admin/scoring-panel");
}
