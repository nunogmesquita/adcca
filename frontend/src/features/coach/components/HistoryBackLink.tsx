import { Icon } from "@/components/ui";
import { useGoBack } from "@/hooks/useGoBack";
import { t } from "@/i18n";

interface HistoryBackLinkProps {
	/** Where to go when the page was opened on its own, with nowhere to go back to. */
	readonly fallback: string;
}

/** "Voltar" to the page the coach came from, whichever it was; else to [fallback]. */
export function HistoryBackLink({ fallback }: HistoryBackLinkProps) {
	const goBack = useGoBack(fallback);
	return (
		<button
			type="button"
			onClick={goBack}
			className="inline-flex min-h-11 cursor-pointer items-center gap-1 text-sm text-text-light transition hover:text-primary"
		>
			<Icon name="arrow_back" size={18} />
			{t("common.back")}
		</button>
	);
}
