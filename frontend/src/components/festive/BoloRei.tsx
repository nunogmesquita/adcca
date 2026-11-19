import { useState } from "react";
import { t } from "@/i18n";
import { BoloReiArt } from "./art";

/** About one slice in five hides the fava. */
export const FAVA_ODDS = 0.2;

export type Slice = "brinde" | "fava";

export function drawSlice(random: () => number): Slice {
	return random() < FAVA_ODDS ? "fava" : "brinde";
}

interface BoloReiProps {
	/** Injected in tests; the draw is made once, on the first tap of the visit. */
	readonly random?: () => number;
	/** Size and position of the cake button. */
	readonly className?: string;
	/** Where the live message region sits. */
	readonly statusClassName?: string;
	/** Look of the message itself, once there is one. */
	readonly messageClassName?: string;
}

/** A bolo-rei to take a slice of: one draw per visit, brinde or fava, as on Dia de Reis. */
export function BoloRei({
	random = Math.random,
	className = "",
	statusClassName = "",
	messageClassName = "",
}: BoloReiProps) {
	const [slice, setSlice] = useState<Slice | null>(null);
	const [again, setAgain] = useState(false);

	let message: string | null = null;
	if (again) message = t("festive.natal.alreadyEaten");
	else if (slice) message = t(slice === "fava" ? "festive.natal.fava" : "festive.natal.brinde");

	return (
		<>
			<button
				type="button"
				aria-label={t("festive.natal.boloReiLabel")}
				onClick={() => (slice ? setAgain(true) : setSlice(drawSlice(random)))}
				className={`cursor-pointer border-0 bg-transparent p-0 focus-visible:outline-3 focus-visible:outline-offset-4 focus-visible:outline-secondary motion-safe:transition-transform motion-safe:hover:-rotate-6 ${className}`}
			>
				<BoloReiArt className="h-full w-full" />
			</button>
			<div role="status" className={statusClassName}>
				{message && <p className={messageClassName}>{message}</p>}
			</div>
		</>
	);
}
