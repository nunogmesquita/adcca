import { t } from "@/i18n";
import { EggArt, type EggPattern } from "./art";

interface HiddenEggProps {
	readonly pattern: EggPattern;
	readonly onFind: () => void;
	/** Size, position and tilt. */
	readonly className?: string;
}

/** One painted egg to find: a real button, labelled for screen readers and keyboards. */
export function HiddenEgg({ pattern, onFind, className = "" }: HiddenEggProps) {
	return (
		<button
			type="button"
			aria-label={t("festive.pascoa.eggLabel")}
			onClick={onFind}
			className={`cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-primary motion-safe:hover:animate-festive-wobble ${className}`}
		>
			<EggArt pattern={pattern} className="h-full w-full" />
		</button>
	);
}
