import { t } from "@/i18n";

/** One hue, darkest for those born earliest in the year. */
const SHADES = ["bg-primary", "bg-primary/70", "bg-primary/45", "bg-primary/25"];

/** The shares of T1 to T4 as a thin bar, with the numbers underneath so colour isn't needed to read it. */
export function QuarterShare({ shares }: Readonly<{ shares: readonly number[] }>) {
	const [t1 = 0, t2 = 0, t3 = 0, t4 = 0] = shares;
	return (
		<div className="min-w-44 space-y-1">
			<div className="flex h-2 gap-0.5" aria-hidden="true">
				{shares.map((share, index) => (
					<span
						key={SHADES[index]}
						className={`rounded-sm ${SHADES[index]}`}
						style={{ width: `${share}%` }}
					/>
				))}
			</div>
			<p className="text-xs tabular-nums text-text-light">
				{t("admin.clubView.shareRow", {
					t1: String(t1),
					t2: String(t2),
					t3: String(t3),
					t4: String(t4),
				})}
			</p>
		</div>
	);
}
