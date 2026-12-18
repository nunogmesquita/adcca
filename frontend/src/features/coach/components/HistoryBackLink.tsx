import { useLocation, useNavigate } from "react-router";
import { Icon } from "@/components/ui";
import { t } from "@/i18n";

interface HistoryBackLinkProps {
	/** Where to go when the page was opened on its own, with nowhere to go back to. */
	readonly fallback: string;
}

/** "Voltar" to the page the coach came from, whichever it was; else to [fallback]. */
export function HistoryBackLink({ fallback }: HistoryBackLinkProps) {
	const navigate = useNavigate();
	const location = useLocation();
	return (
		<button
			type="button"
			onClick={() => (location.key === "default" ? navigate(fallback) : navigate(-1))}
			className="inline-flex min-h-11 cursor-pointer items-center gap-1 text-sm text-text-light transition hover:text-primary"
		>
			<Icon name="arrow_back" size={18} />
			{t("common.back")}
		</button>
	);
}
