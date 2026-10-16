import { useEffect, useState } from "react";
import type { NewStaffPerson, StaffCandidate, StaffFunctionEntry } from "@/api/coachTeams";
import { Field } from "@/components/form/Field";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";
import { StaffFunctionPicker, staffFunctionsProblem } from "./StaffFunctionPicker";

const SEARCH_DELAY_MS = 250;
const NAME_MAX = 100;
const PHONE_LENGTH = 9;

type Mode = "existing" | "new";

interface AddStaffDialogProps {
	/** People who could join the team, matching the typed name. */
	readonly search: (query: string) => Promise<StaffCandidate[]>;
	readonly onAddExisting: (coachId: string, functions: StaffFunctionEntry[]) => Promise<void>;
	readonly onCreate: (person: NewStaffPerson) => Promise<void>;
	readonly onClose: () => void;
}

/** Adds someone to the team's staff: a person already in the club, or a new one without a login. */
export function AddStaffDialog({ search, onAddExisting, onCreate, onClose }: AddStaffDialogProps) {
	const [mode, setMode] = useState<Mode>("existing");
	const [query, setQuery] = useState("");
	const [candidates, setCandidates] = useState<StaffCandidate[]>([]);
	const [picked, setPicked] = useState<StaffCandidate | null>(null);
	const [givenName, setGivenName] = useState("");
	const [familyName, setFamilyName] = useState("");
	const [phone, setPhone] = useState("");
	const [functions, setFunctions] = useState<StaffFunctionEntry[]>([]);
	const [saving, setSaving] = useState(false);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		if (mode !== "existing") return;
		let cancelled = false;
		const timer = setTimeout(() => {
			search(query)
				.then((found) => {
					if (!cancelled) setCandidates(found);
				})
				.catch(() => {
					if (!cancelled) setCandidates([]);
				});
		}, SEARCH_DELAY_MS);
		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	}, [mode, query, search]);

	const problem = staffFunctionsProblem(functions);
	const missingPerson = mode === "existing" ? picked === null : givenName.trim() === "";
	const phoneInvalid = mode === "new" && phone !== "" && !/^9\d{8}$/.test(phone);

	const submit = async (e: React.SyntheticEvent) => {
		e.preventDefault();
		if (problem || missingPerson || phoneInvalid) return;
		setSaving(true);
		setError(null);
		try {
			if (mode === "existing" && picked) await onAddExisting(picked.coachId, functions);
			else {
				await onCreate({
					givenName: givenName.trim(),
					familyName: familyName.trim() || undefined,
					phone: phone || undefined,
					functions,
				});
			}
		} catch (err) {
			setError(err instanceof Error ? err.message : t("coach.staff.errorSave"));
		} finally {
			setSaving(false);
		}
	};

	return (
		<Dialog open onClose={onClose} title={t("coach.staff.addTitle")} maxWidth="max-w-xl">
			<form onSubmit={submit} className="space-y-5">
				<div role="tablist" className="flex gap-1 rounded-lg bg-surface-container p-1">
					{(["existing", "new"] as const).map((m) => (
						<button
							key={m}
							type="button"
							role="tab"
							aria-selected={mode === m}
							onClick={() => setMode(m)}
							className={`min-h-11 flex-1 cursor-pointer rounded-md px-3 text-sm font-medium transition ${
								mode === m
									? "bg-surface text-primary shadow-sm"
									: "text-text-light hover:text-on-surface"
							}`}
						>
							{t(m === "existing" ? "coach.staff.existingTab" : "coach.staff.newTab")}
						</button>
					))}
				</div>

				{error && <Alert>{error}</Alert>}

				{mode === "existing" ? (
					<div>
						<Field
							label={t("coach.staff.search")}
							value={query}
							onChange={(v) => {
								setQuery(v);
								setPicked(null);
							}}
							placeholder={t("coach.staff.searchPlaceholder")}
						/>
						{candidates.length === 0 ? (
							<p className="mt-3 text-sm text-text-light">{t("coach.staff.noCandidates")}</p>
						) : (
							<ul className="mt-3 max-h-56 divide-y divide-border overflow-y-auto rounded-lg border border-border">
								{candidates.map((c) => (
									<li key={c.coachId}>
										<button
											type="button"
											aria-pressed={picked?.coachId === c.coachId}
											onClick={() => setPicked(c)}
											className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-left text-sm transition hover:bg-surface-dim ${
												picked?.coachId === c.coachId
													? "bg-primary/10 font-medium text-primary"
													: "text-on-surface"
											}`}
										>
											<span className="truncate">{c.name}</span>
											{c.kind === "STAFF" && (
												<Badge variant="gray">{t("coach.staff.noLogin")}</Badge>
											)}
										</button>
									</li>
								))}
							</ul>
						)}
					</div>
				) : (
					<div className="space-y-3">
						<p className="text-xs text-text-light">{t("coach.staff.newPersonHint")}</p>
						<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
							<Field
								label={t("coach.staff.givenName")}
								value={givenName}
								onChange={setGivenName}
								maxLength={NAME_MAX}
								required
							/>
							<Field
								label={t("coach.staff.familyName")}
								value={familyName}
								onChange={setFamilyName}
								maxLength={NAME_MAX}
							/>
						</div>
						<Field
							label={t("coach.staff.phone")}
							value={phone}
							onChange={setPhone}
							digitsOnly
							maxLength={PHONE_LENGTH}
							type="tel"
						/>
					</div>
				)}

				<StaffFunctionPicker value={functions} onChange={setFunctions} />

				<DialogFooter>
					<Button type="button" variant="outline" onClick={onClose}>
						{t("common.cancel")}
					</Button>
					<Button
						type="submit"
						loading={saving}
						loadingText={t("common.saving")}
						disabled={saving || problem !== null || missingPerson || phoneInvalid}
					>
						{t("coach.staff.addConfirm")}
					</Button>
				</DialogFooter>
			</form>
		</Dialog>
	);
}
