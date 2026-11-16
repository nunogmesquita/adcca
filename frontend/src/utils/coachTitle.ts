import type { Gender } from "@/api/coaches";
import { t } from "@/i18n";

/** "Treinador" or "Treinadora"; "Treinador(a)" while the coach's gender is not set. */
export function coachTitle(gender: Gender | null | undefined): string {
	if (gender === "M") return t("data.coachTitle.M");
	if (gender === "F") return t("data.coachTitle.F");
	return t("data.coachTitle.unknown");
}
