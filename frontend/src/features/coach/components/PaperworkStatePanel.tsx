import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/Alert";
import { ChipGroup } from "@/components/ui/ChipGroup";
import { StatusBadge } from "@/components/ui/StatusBadge";
import type { StatusKind } from "@/components/ui/status";
import { errorMessage } from "@/utils/errorMessage";

/** What a paperwork panel shows: whether it applies, and where it stands this season. */
export interface PaperworkState<S extends string> {
	readonly applies: boolean;
	readonly status: S;
}

interface PaperworkStatePanelProps<S extends string> {
	readonly title: string;
	/** The badge's kind in the shared status map, e.g. "emd". */
	readonly badge: StatusKind;
	/** The states in order, each with what the chip reads. */
	readonly options: readonly { readonly value: S; readonly label: string }[];
	readonly load: () => Promise<PaperworkState<S>>;
	readonly save: (status: S) => Promise<PaperworkState<S>>;
	readonly canEdit: boolean;
	readonly errorLoad: string;
	readonly errorSave: string;
	readonly savedText: string;
	/** Drawn as a card of its own, e.g. among the sections of the athlete record. */
	readonly card?: boolean;
}

/**
 * A piece of season paperwork (the EMD, Modelo 2): its badge, and for those who may change it, one
 * chip per state, saved as soon as it is picked. Nothing shows for an athlete it does not apply to.
 */
export function PaperworkStatePanel<S extends string>({
	title,
	badge,
	options,
	load,
	save,
	canEdit,
	errorLoad,
	errorSave,
	savedText,
	card = false,
}: PaperworkStatePanelProps<S>) {
	const [state, setState] = useState<PaperworkState<S> | null>(null);
	const [saved, setSaved] = useState(false);
	const [error, setError] = useState<string | null>(null);

	// biome-ignore lint/correctness/useExhaustiveDependencies: loads once per panel; load is a new function each render
	useEffect(() => {
		let current = true;
		load()
			.then((loaded) => current && setState(loaded))
			.catch((err) => current && setError(errorMessage(err, errorLoad)));
		return () => {
			current = false;
		};
	}, []);

	if (error && !state) return <Alert>{error}</Alert>;
	if (!state?.applies) return null;

	const pick = async (status: S) => {
		const before = state;
		setState({ ...state, status });
		setSaved(false);
		setError(null);
		try {
			setState(await save(status));
			setSaved(true);
		} catch (err) {
			setState(before);
			setError(errorMessage(err, errorSave));
		}
	};

	return (
		<section
			aria-label={title}
			className={`space-y-3 ${card ? "mb-4 rounded-xl border border-border bg-surface p-4 sm:mb-6 sm:p-6" : ""}`}
		>
			<div className="flex flex-wrap items-center gap-2">
				<h2 className="text-base font-semibold text-on-surface">{title}</h2>
				<StatusBadge kind={badge} status={state.status} />
			</div>
			{error && <Alert>{error}</Alert>}
			{canEdit && (
				<div className="flex flex-wrap items-center gap-3">
					<ChipGroup<S>
						legend={title}
						hideLegend
						name={`paperwork-${badge}`}
						options={options}
						value={state.status}
						onChange={(status) => void pick(status)}
						wrap
					/>
					<p role="status" className="text-sm text-text-light">
						{saved ? savedText : ""}
					</p>
				</div>
			)}
		</section>
	);
}
