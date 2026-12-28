import { ICONS, Icon } from "@/components/ui";
import { t } from "@/i18n";

interface FavouriteStarProps {
	/** What is starred, for the button's name. */
	readonly name: string;
	readonly favourite: boolean;
	readonly onChange: (favourite: boolean) => void;
}

/** The star that marks something as one of the coach's favourites, solid once it is. */
export function FavouriteStar({ name, favourite, onChange }: FavouriteStarProps) {
	return (
		<button
			type="button"
			aria-pressed={favourite}
			aria-label={t("coach.library.favourite.star", { name })}
			title={t(`coach.library.favourite.${favourite ? "remove" : "add"}`)}
			onClick={() => onChange(!favourite)}
			className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg transition hover:bg-surface-container ${
				favourite ? "text-amber-500" : "text-text-light hover:text-on-surface"
			}`}
		>
			<Icon name={ICONS.favourite} size={22} filled={favourite} />
		</button>
	);
}
