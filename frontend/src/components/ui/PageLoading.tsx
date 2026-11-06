import { t } from "@/i18n";
import { Crest } from "./Crest";

/** While a signed-in area downloads or checks the session: the crest on the page background. */
export function PageLoading() {
	return (
		<div
			role="status"
			className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-surface-dim text-sm text-text-light"
		>
			<Crest className="h-14 w-auto motion-safe:animate-pulse" size={56} alt="" />
			{t("common.loading")}
		</div>
	);
}
