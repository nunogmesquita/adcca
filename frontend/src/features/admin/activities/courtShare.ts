import type { CourtShare } from "@/api/activities";
import { t } from "@/i18n";

export const COURT_SHARES: readonly CourtShare[] = ["FULL", "HALF", "THIRD", "QUARTER"];

export const courtShareLabel = (share: CourtShare) => t(`admin.activities.courtShare.${share}`);
