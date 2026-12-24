import { useEffect, useState } from "react";
import { t } from "@/i18n";

interface CountdownProps {
	/** When it ends, by the server's clock. */
	readonly until: string;
	/** The server's clock minus this device's, in ms. */
	readonly clockOffset: number;
	readonly onEnd: () => void;
}

/** The time left as "3:42". Silent for screen readers, which would otherwise read every second. */
export function Countdown({ until, clockOffset, onEnd }: CountdownProps) {
	const end = Date.parse(until) - clockOffset;
	const [now, setNow] = useState(() => Date.now());
	const left = Math.max(0, Math.ceil((end - now) / 1000));

	useEffect(() => {
		const timer = setInterval(() => setNow(Date.now()), 1000);
		return () => clearInterval(timer);
	}, []);

	useEffect(() => {
		if (left === 0) onEnd();
	}, [left, onEnd]);

	return (
		<p
			role="timer"
			aria-live="off"
			aria-label={t("payment.waiting.timeLeft")}
			className="font-display text-[5.5rem] font-extrabold leading-[0.95] tabular-nums text-navy lg:text-[7.5rem]"
		>
			{Math.floor(left / 60)}:{String(left % 60).padStart(2, "0")}
		</p>
	);
}
