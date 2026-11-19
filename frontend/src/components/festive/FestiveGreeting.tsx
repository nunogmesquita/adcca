import { useState } from "react";
import { t } from "@/i18n";
import type { Festivity } from "@/utils/festivity";
import { BoloRei } from "./BoloRei";
import { HiddenEgg } from "./HiddenEgg";

interface FestiveGreetingProps {
	readonly festivity: Festivity | null;
	/** The signed-in person's name; the first name is used. Without one, the club line is shown. */
	readonly name?: string | null;
	readonly random?: () => number;
	readonly className?: string;
}

function firstName(name: string | null | undefined): string | null {
	return name?.trim().split(/\s+/)[0] || null;
}

/** Portal homes: one festive line with a small find beside it (a bolo-rei or an egg). */
export function FestiveGreeting({ festivity, name, random, className = "" }: FestiveGreetingProps) {
	const [eggFound, setEggFound] = useState(false);
	if (!festivity) return null;

	const first = firstName(name);
	const line = first
		? t(`festive.${festivity}.greeting`, { name: first })
		: `${t(`festive.${festivity}.clubLine`)}.`;
	const message = "text-sm text-on-surface-variant";

	return (
		<div className={`flex flex-wrap items-center gap-x-3 gap-y-1 ${className}`}>
			<p className="text-sm font-semibold text-on-surface">{line}</p>
			{festivity === "natal" ? (
				<BoloRei
					random={random}
					className="h-9 w-9"
					statusClassName=""
					messageClassName={message}
				/>
			) : (
				<>
					<HiddenEgg
						pattern="dots"
						onFind={() => setEggFound(true)}
						className="h-8 w-6 -rotate-12"
					/>
					<div role="status">
						{eggFound && <p className={message}>{t("festive.pascoa.eggFound")}</p>}
					</div>
				</>
			)}
		</div>
	);
}
