import { ResponsiveImage } from "@/components/ui";
import { t } from "@/i18n";

interface TrophyCountProps {
	/** How many titles the sport has won. */
	readonly titles: number;
	/** The sport's name, as on its tab: "Futsal". */
	readonly sport: string;
	/** Finals and podiums, told under the count; left out when there are none. */
	readonly others: number;
}

/** The club's cup beside a sport's title count, for the palmarés header. */
export function TrophyCount({ titles, sport, others }: Readonly<TrophyCountProps>) {
	return (
		<div className="flex shrink-0 items-center gap-5 rounded-xl bg-white py-4 pl-4 pr-7 text-navy">
			<ResponsiveImage
				src="/images/palmares/taca.png"
				alt={t("pages.conquistas.cupAlt")}
				sizes="120px"
				className="h-[150px] w-[120px] object-cover"
			/>
			<p className="flex flex-col">
				<span className="font-display text-8xl font-black leading-[0.85] text-primary">
					{titles}
				</span>
				<span className="whitespace-nowrap font-display text-2xl font-extrabold uppercase">
					{titles === 1
						? t("pages.conquistas.trophyOne", { sport })
						: t("pages.conquistas.trophyMany", { sport })}
				</span>
				{others > 0 && (
					<span className="text-body-sm mt-1 whitespace-nowrap text-on-surface-variant">
						{others === 1
							? t("pages.conquistas.trophyOthersOne")
							: t("pages.conquistas.trophyOthers", { count: others })}
					</span>
				)}
			</p>
		</div>
	);
}
