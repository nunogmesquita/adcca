import { Icon } from "@/components/ui";
import { t } from "@/i18n";

interface PresenceToggleProps {
	/** Whose presence it is, for the labels. */
	readonly name: string;
	readonly present: boolean;
	readonly onPresent: () => void;
	readonly onMissed: () => void;
}

const HALF =
	"flex h-12 min-w-13 cursor-pointer items-center justify-center gap-1.5 px-3 text-sm font-semibold transition focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
const OFF = "bg-surface text-text-light hover:bg-surface-dim";

/** Came or not, one tap each: a green tick and a red cross, with the words from a tablet up. */
export function PresenceToggle({ name, present, onPresent, onMissed }: PresenceToggleProps) {
	return (
		<fieldset className="flex shrink-0 border border-outline">
			<legend className="sr-only">{t("coach.presences.mark", { name })}</legend>
			<button
				type="button"
				aria-pressed={present}
				aria-label={`${name}: ${t("coach.presences.present")}`}
				onClick={onPresent}
				className={`${HALF} ${present ? "bg-status-success-text text-surface" : OFF}`}
			>
				<Icon name="check" size={24} />
				<span className="hidden md:inline">{t("coach.presences.present")}</span>
			</button>
			<button
				type="button"
				aria-pressed={!present}
				aria-label={`${name}: ${t("coach.presences.missed")}`}
				onClick={onMissed}
				className={`${HALF} ${present ? OFF : "bg-status-danger-text text-surface"}`}
			>
				<Icon name="close" size={24} />
				<span className="hidden md:inline">{t("coach.presences.missed")}</span>
			</button>
		</fieldset>
	);
}
