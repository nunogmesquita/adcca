import { Button } from "@/components/ui/Button";
import { Icon } from "@/components/ui/Icon";
import { t } from "@/i18n";
import { formatClock } from "../liveGame";

interface TimeoutBannerProps {
	/** The team that asked for the timeout. */
	readonly teamName: string;
	/** What is left of the minute; the clock does not restart by itself when it runs out. */
	readonly secondsLeft: number;
	readonly canResume: boolean;
	readonly onResume: () => void;
}

/** While a timeout stops the game: who asked for it, its minute counting down, and the button to play on. */
export function TimeoutBanner({ teamName, secondsLeft, canResume, onResume }: TimeoutBannerProps) {
	const over = secondsLeft === 0;
	return (
		<section
			aria-label={t("coach.live.timeoutBanner", { team: teamName })}
			className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 ${
				over
					? "border-status-danger-text bg-status-danger-bg text-status-danger-text"
					: "border-status-warning-text bg-status-warning-bg text-status-warning-text"
			}`}
		>
			<p className="flex items-center gap-2 font-semibold">
				<Icon name="timer" size={24} />
				{t("coach.live.timeoutBanner", { team: teamName })}
				<span
					role="timer"
					aria-label={formatClock(secondsLeft)}
					className="font-display text-2xl tabular-nums"
				>
					{formatClock(secondsLeft)}
				</span>
			</p>
			<Button onClick={onResume} disabled={!canResume} className="min-h-12 px-6 text-base">
				<Icon name="play_arrow" size={22} />
				{t("coach.live.resume")}
			</Button>
		</section>
	);
}
