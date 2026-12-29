import { useEffect, useState } from "react";
import {
	type NewStaffPerson,
	STAFF_ROLES,
	type StaffCandidate,
	type StaffFunction,
	type StaffFunctionEntry,
	teamStaffFunctions,
} from "@/api/coachTeams";
import { PhoneField } from "@/components/form";
import { Field } from "@/components/form/Field";
import { SearchField } from "@/components/form/SearchField";
import { StaffFunctionPicker, staffFunctionsProblem } from "@/components/form/StaffFunctionPicker";
import { EmptyState } from "@/components/ui";
import { Badge } from "@/components/ui/Badge";
import { FormDialog } from "@/components/ui/FormDialog";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { useDebouncedValue } from "@/hooks/useDebouncedValue";
import { t } from "@/i18n";
import { validatePhone } from "@/utils/validation";

const NAME_MAX = 255;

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

	const debouncedQuery = useDebouncedValue(query);

	useEffect(() => {
		if (mode !== "existing") return;
		let cancelled = false;
		search(debouncedQuery)
			.then((found) => {
				if (!cancelled) setCandidates(found);
			})
			.catch(() => {
				if (!cancelled) setCandidates([]);
			});
		return () => {
			cancelled = true;
		};
	}, [mode, debouncedQuery, search]);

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
	const phoneInvalid = mode === "new" && phone !== "" && !validatePhone(phone);

	const add = () =>
		mode === "existing" && picked
			? onAddExisting(picked.coachId, functions)
			: onCreate({ fullName: fullName.trim(), phone: phone || undefined, functions });

	return (
		<FormDialog
			title={t("coach.staff.addTitle")}
			maxWidth="max-w-xl"
			submitLabel={t("coach.staff.addConfirm")}
			submitDisabled={problem !== null || missingPerson || phoneInvalid}
			onSubmit={add}
			onClose={onClose}
		>
			<SegmentedControl
				legend={t("coach.staff.addTitle")}
				name="staff-mode"
				options={[
					{ value: "existing", label: t("coach.staff.existingTab") },
					{ value: "new", label: t("coach.staff.newTab") },
				]}
				value={mode}
				onChange={(m) => {
					setMode(m);
					keepOnly(m === "new" ? STAFF_ROLES : undefined);
				}}
			/>

			{mode === "existing" ? (
				<div>
					<SearchField
						label={t("coach.staff.search")}
						showLabel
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
						<ul className="mt-3 max-h-56 divide-y divide-border overflow-y-auto border border-outline">
							{candidates.map((c) => (
								<li key={c.coachId}>
									<button
										type="button"
										aria-pressed={picked?.coachId === c.coachId}
										onClick={() => {
											setPicked(c);
											keepOnly(c.kind === "STAFF" ? c.roles.map((r) => r.function) : undefined);
										}}
										className={`flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 px-3 py-2 text-start text-sm transition ${
											picked?.coachId === c.coachId
												? "bg-navy-fill font-medium text-on-navy-fill"
												: "text-on-surface hover:bg-surface-dim"
										}`}
									>
										<span className="truncate">{c.name}</span>
										{c.kind === "STAFF" && <Badge variant="gray">{t("coach.staff.noLogin")}</Badge>}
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
					<PhoneField value={phone} onChange={setPhone} />
				</div>
			)}

			<StaffFunctionPicker
				value={functions}
				onChange={setFunctions}
				options={options}
				hint={mode === "new" ? t("coach.staff.newRolesHint") : undefined}
			/>
		</FormDialog>
	);
}
