import type { ReactNode } from "react";
import { FormPageHeader } from "@/components/form";
import { useActiveSeason } from "@/hooks/useActiveSeason";
import { usePageMeta } from "@/hooks/usePageMeta";
import { t } from "@/i18n";

interface EnrollmentPageFrameProps {
	/** The whole page width, for the first choice; the forms keep to a column. */
	readonly wide?: boolean;
	readonly children: ReactNode;
}

/** What every page of the season's enrolment shares: the title bar with the season, and its column. */
export function EnrollmentPageFrame({ wide = false, children }: EnrollmentPageFrameProps) {
	usePageMeta({ title: t("enrollment.pageTitle") });
	const { season } = useActiveSeason();
	return (
		<div>
			<FormPageHeader
				title={t("enrollment.pageTitle")}
				subtitle={season ? t("enrollment.season", { season }) : null}
			/>
			<div className={wide ? "container py-10" : "container max-w-2xl py-10"}>{children}</div>
		</div>
	);
}
