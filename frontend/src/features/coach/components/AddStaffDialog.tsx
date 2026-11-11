import { useEffect, useState } from "react";
import {
	type NewStaffPerson,
	STAFF_ROLES,
	type StaffCandidate,
	type StaffFunction,
	type StaffFunctionEntry,
	teamStaffFunctions,
} from "@/api/coachTeams";
import { Field } from "@/components/form/Field";
import { StaffFunctionPicker, staffFunctionsProblem } from "@/components/form/StaffFunctionPicker";
import { EmptyState } from "@/components/ui";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogFooter } from "@/components/ui/Dialog";
import { t } from "@/i18n";

const SEARCH_DELAY_MS = 250;
const NAME_MAX = 255;
const PHONE_LENGTH = 9;

type Mode = "existing" | "new";

interface AddStaffDialogProps {
	/** People who could join the team, matching the typed name. */
	readonly search: (query: string) => Promise<StaffCandidate[]>;
	readonly onAddExisting: (coachId: string, functions: StaffFunctionEntry[]) => Promise<void>;
	readonly onCreate: (person: NewStaffPerson) => Promise<void>;
	readonly onClose: () => void;
	/** False for a team without goalkeepers: no goalkeeper coach is offered. */
	readonly goalkeeper?: boolean;
}

/** Adds someone to the team's staff: a person already in the club, or a new one without a login. */
export function AddStaffDialog({
	search,
	onAddExisting,
	onCreate,
	onClose,
	goalkeeper = true,
}: AddStaffDialogProps) {
	const [mode, setMode] = useState<Mode>("existing");
	const [query, setQuery] = useState("");
	const [candidates, setCandidates] = useState<StaffCandidate[]>([]);
	const [picked, setPicked] = useState<StaffCandidate | null>(null);
	const [fullName, setFullName] = useState("");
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

	// A new person is staff, and a STAFF person can only be given their roles.
	const options: readonly StaffFunction[] = teamStaffFunctions(
		goalkeeper,
		mode === "new"
			? STAFF_ROLES
			: picked?.kind === "STAFF"
				? picked.roles.map((r) => r.function)
				: undefined,
	);
	const keepOnly = (kept: readonly StaffFunction[] | undefined) =>
		setFunctions((current) => (kept ? current.filter((f) => kept.includes(f.function)) : current));

	const problem = staffFunctionsProblem(functions);
	const missingPerson = mode === "existing" ? picked === null : fullName.trim() === "";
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
					fullName: fullName.trim(),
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
							onClick={() => {
								setMode(m);
								keepOnly(m === "new" ? STAFF_ROLES : undefined);
							}}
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
							<EmptyState
								variant="section"
								message={t("coach.staff.noCandidates")}
								className="mt-3"
							/>
						) : (
							<ul className="mt-3 max-h-56 divide-y divide-border overflow-y-auto rounded-lg border border-border">
								{candidates.map((c) => (
									<li key={c.coachId}>
										<button
											type="button"
											aria-pressed={picked?.coachId === c.coachId}
											onClick={() => {
												setPicked(c);
												keepOnly(c.kind === "STAFF" ? c.roles.map((r) => r.function) : undefined);
											}}
											className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-start text-sm transition hover:bg-surface-dim ${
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
						<Field
							label={t("coach.staff.fullName")}
							value={fullName}
							onChange={setFullName}
							maxLength={NAME_MAX}
							required
						/>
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

				<StaffFunctionPicker
					value={functions}
					onChange={setFunctions}
					options={options}
					hint={mode === "new" ? t("coach.staff.newRolesHint") : undefined}
				/>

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
