import type React from "react";
import { useEffect, useState } from "react";
import {
	type AssociationSettings,
	activateSeason,
	type CreateSeasonRequest,
	createLocation,
	createProgram,
	createSeason,
	createSport,
	deleteLocation,
	deleteProgram,
	deleteSeason,
	deleteSport,
	fetchAdminActivities,
	fetchLocations,
	fetchPrograms,
	fetchSeasons,
	fetchSettings,
	fetchSports,
	inviteAdmin,
	type Season,
	updateSettings,
} from "@/api/admin.ts";

const PAIRS: { key: keyof AssociationSettings; label: string }[] = [
	{ key: "siblingMultiActivityCumulative", label: "Irmãos + Múltiplas atividades" },
	{ key: "siblingCoachChildCumulative", label: "Irmãos + Filho de treinador" },
	{ key: "multiActivityCoachChildCumulative", label: "Múltiplas atividades + Filho de treinador" },
];

export function SettingsPage() {
	const [form, setForm] = useState<AssociationSettings | null>(null);
	const [settingsMsg, setSettingsMsg] = useState<{ ok: boolean; text: string } | null>(null);
	const [settingsLoading, setSettingsLoading] = useState(false);
	const [showCumulativeDialog, setShowCumulativeDialog] = useState(false);

	const [seasons, setSeasons] = useState<Season[]>([]);
	const [activities, setActivities] = useState<{ id: string; sport: string; level: string }[]>([]);
	const [seasonName, setSeasonName] = useState(() => {
		const y = new Date().getFullYear();
		return `${y + 1}/${y + 2}`;
	});
	const [copyFrom, setCopyFrom] = useState("");
	const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
	const [seasonLoading, setSeasonLoading] = useState(false);
	const [seasonMsg, setSeasonMsg] = useState<{ ok: boolean; text: string } | null>(null);

	// Confirmation dialogs
	const [confirmCreate, setConfirmCreate] = useState(false);
	const [confirmDelete, setConfirmDelete] = useState<Season | null>(null);
	const [deleteLoading, setDeleteLoading] = useState(false);

	// Invite admin
	const [inviteEmail, setInviteEmail] = useState("");
	const [inviteLoading, setInviteLoading] = useState(false);
	const [inviteMsg, setInviteMsg] = useState<{ ok: boolean; text: string } | null>(null);

	// Sports / Locations / Programs
	const [sports, setSports] = useState<string[]>([]);
	const [locations, setLocations] = useState<string[]>([]);
	const [programs, setPrograms] = useState<string[]>([]);

	useEffect(() => {
		fetchSettings().then((s) => setForm(s));
		fetchSeasons().then(setSeasons);
		fetchSports().then(setSports);
		fetchLocations().then(setLocations);
		fetchPrograms().then(setPrograms);
	}, []);

	useEffect(() => {
		if (!copyFrom) return;
		fetchAdminActivities(copyFrom).then((acts) =>
			setActivities(acts.map((a) => ({ id: a.id, sport: a.sport, level: a.level }))),
		);
	}, [copyFrom]);

	function setField<K extends keyof AssociationSettings>(key: K, value: AssociationSettings[K]) {
		setForm((prev) => (prev ? { ...prev, [key]: value } : prev));
	}

	function anyPairActive(f: AssociationSettings) {
		return PAIRS.some((p) => f[p.key]);
	}

	function handleCumulativeToggle() {
		if (!form) return;
		if (anyPairActive(form)) {
			setForm({
				...form,
				siblingMultiActivityCumulative: false,
				siblingCoachChildCumulative: false,
				multiActivityCoachChildCumulative: false,
			});
		} else {
			setShowCumulativeDialog(true);
		}
	}

	async function handleSaveSettings(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		if (!form) return;
		setSettingsLoading(true);
		setSettingsMsg(null);
		try {
			const saved = await updateSettings(form);
			setForm(saved);
			setSettingsMsg({ ok: true, text: "Configurações guardadas com sucesso." });
		} catch (err) {
			setSettingsMsg({ ok: false, text: err instanceof Error ? err.message : "Erro ao guardar." });
		}
		setSettingsLoading(false);
	}

	function toggleActivity(id: string) {
		setSelectedIds((prev) => {
			const next = new Set(prev);
			next.has(id) ? next.delete(id) : next.add(id);
			return next;
		});
	}

	async function handleCreateSeasonConfirmed() {
		setConfirmCreate(false);
		setSeasonLoading(true);
		setSeasonMsg(null);
		try {
			const req: CreateSeasonRequest = {
				name: seasonName,
				copyFromSeason: copyFrom || undefined,
				activityIdsToCopy: copyFrom ? [...selectedIds] : undefined,
			};
			await createSeason(req);
			const updated = await fetchSeasons();
			setSeasons(updated);
			setSeasonMsg({ ok: true, text: `Época "${seasonName}" criada com sucesso.` });
			setCopyFrom("");
			setSelectedIds(new Set());
		} catch (err) {
			setSeasonMsg({
				ok: false,
				text: err instanceof Error ? err.message : "Erro ao criar época.",
			});
		}
		setSeasonLoading(false);
	}

	async function handleDeleteSeasonConfirmed() {
		if (!confirmDelete) return;
		setDeleteLoading(true);
		setSeasonMsg(null);
		try {
			await deleteSeason(confirmDelete.id);
			const updated = await fetchSeasons();
			setSeasons(updated);
			setSeasonMsg({ ok: true, text: `Época "${confirmDelete.name}" eliminada com sucesso.` });
		} catch (err) {
			setSeasonMsg({
				ok: false,
				text: err instanceof Error ? err.message : "Erro ao eliminar época.",
			});
		}
		setDeleteLoading(false);
		setConfirmDelete(null);
	}

	async function handleActivateSeason(season: Season) {
		setSeasonMsg(null);
		try {
			await activateSeason(season.id);
			const updated = await fetchSeasons();
			setSeasons(updated);
			setSeasonMsg({ ok: true, text: `Época "${season.name}" definida como ativa.` });
		} catch (err) {
			setSeasonMsg({
				ok: false,
				text: err instanceof Error ? err.message : "Erro ao ativar época.",
			});
		}
	}

	async function handleInviteAdmin(e: React.SyntheticEvent<HTMLFormElement, SubmitEvent>) {
		e.preventDefault();
		setInviteLoading(true);
		setInviteMsg(null);
		try {
			await inviteAdmin(inviteEmail.trim());
			setInviteMsg({ ok: true, text: `Convite enviado para ${inviteEmail.trim()}.` });
			setInviteEmail("");
		} catch (err) {
			setInviteMsg({
				ok: false,
				text: err instanceof Error ? err.message : "Erro ao enviar convite.",
			});
		}
		setInviteLoading(false);
	}

	if (!form) return <p className="text-sm text-text-light">A carregar...</p>;

	const activeSeason = seasons.find((s) => s.active);

	return (
		<div className="space-y-6">
			<h1 className="font-heading text-xl font-semibold text-gray-800">Configurações</h1>

			{/* Active season indicator */}
			{activeSeason && (
				<div className="rounded-lg border border-border bg-white px-4 py-3 text-sm text-text-light">
					Época ativa: <strong className="text-gray-800">{activeSeason.name}</strong>
				</div>
			)}

			<div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
				{/* Discounts */}
				<section className="rounded-xl border border-border bg-white p-6 shadow-sm">
					<h2 className="mb-4 text-sm font-semibold text-gray-700">Descontos</h2>
					<form onSubmit={handleSaveSettings} className="space-y-4">
						<PercentField
							id="sibling-discount"
							label="Desconto irmãos (%)"
							value={form.siblingDiscount}
							onChange={(v) => setField("siblingDiscount", v)}
						/>
						<PercentField
							id="multi-activity-discount"
							label="Desconto múltiplas atividades (%)"
							value={form.multiActivityDiscount}
							onChange={(v) => setField("multiActivityDiscount", v)}
						/>
						<PercentField
							id="coach-child-discount"
							label="Desconto filho de treinador (%)"
							value={form.coachChildDiscount}
							onChange={(v) => setField("coachChildDiscount", v)}
						/>

						<div className="flex items-center justify-between">
							<label className="flex cursor-pointer items-center gap-3" htmlFor="cumulative-toggle">
								<input
									id="cumulative-toggle"
									type="checkbox"
									checked={anyPairActive(form)}
									onChange={handleCumulativeToggle}
									className="h-4 w-4 accent-primary"
								/>
								<span className="text-sm text-gray-800">Descontos cumulativos</span>
							</label>
							{anyPairActive(form) && (
								<button
									type="button"
									onClick={() => setShowCumulativeDialog(true)}
									className="text-xs text-primary hover:underline cursor-pointer"
								>
									Configurar
								</button>
							)}
						</div>

						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="payment-day">
								Dia do mês para envio de pagamentos
							</label>
							<input
								id="payment-day"
								type="number"
								min={1}
								max={28}
								value={form.paymentDayOfMonth}
								onChange={(e) => setField("paymentDayOfMonth", Number(e.target.value))}
								className="form-input w-24"
							/>
						</div>

						{settingsMsg && <Feedback ok={settingsMsg.ok} text={settingsMsg.text} />}

						<button
							type="submit"
							disabled={settingsLoading}
							className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
						>
							{settingsLoading ? "A guardar..." : "Guardar"}
						</button>
					</form>
				</section>

				{/* Seasons management */}
				<section className="rounded-xl border border-border bg-white p-6 shadow-sm">
					<h2 className="mb-4 text-sm font-semibold text-gray-700">Épocas</h2>

					{seasonMsg && <Feedback ok={seasonMsg.ok} text={seasonMsg.text} />}

					{/* Season list */}
					{seasons.length > 0 && (
						<div className="mb-6 space-y-2">
							{seasons.map((s) => (
								<div
									key={s.id}
									className="flex items-center justify-between rounded-lg border border-border px-3 py-2"
								>
									<div className="flex items-center gap-2">
										<span className="text-sm font-medium text-gray-800">{s.name}</span>
										{s.active && (
											<span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-semibold text-green-700">
												Ativa
											</span>
										)}
									</div>
									<div className="flex items-center gap-2">
										{!s.active && (
											<>
												<button
													type="button"
													onClick={() => handleActivateSeason(s)}
													className="rounded bg-primary/10 px-2 py-1 text-xs font-medium text-primary hover:bg-primary/20 cursor-pointer"
												>
													Definir como ativa
												</button>
												<button
													type="button"
													onClick={() => setConfirmDelete(s)}
													className="rounded bg-red-50 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-100 cursor-pointer"
												>
													Eliminar
												</button>
											</>
										)}
									</div>
								</div>
							))}
						</div>
					)}

					{/* Create new season */}
					<h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-text-light">
						Criar nova época
					</h3>
					<div className="space-y-4">
						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="season-name">
								Nome da época
							</label>
							<input
								id="season-name"
								type="text"
								value={seasonName}
								onChange={(e) => setSeasonName(e.target.value)}
								placeholder="2027/2028"
								className="form-input"
							/>
						</div>

						<div>
							<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="copy-from">
								Copiar atividades de (opcional)
							</label>
							<select
								id="copy-from"
								value={copyFrom}
								onChange={(e) => {
									setCopyFrom(e.target.value);
									setSelectedIds(new Set());
								}}
								className="form-input"
							>
								<option value="">Não copiar</option>
								{seasons.map((s) => (
									<option key={s.id} value={s.name}>
										{s.name}
									</option>
								))}
							</select>
						</div>

						{copyFrom && activities.length > 0 && (
							<div>
								<div className="mb-2 flex items-center justify-between">
									<span className="text-sm font-medium text-gray-800">Atividades a copiar</span>
									<div className="flex gap-2">
										<button
											type="button"
											onClick={() => setSelectedIds(new Set(activities.map((a) => a.id)))}
											className="text-xs text-primary hover:underline"
										>
											Todas
										</button>
										<button
											type="button"
											onClick={() => setSelectedIds(new Set())}
											className="text-xs text-text-light hover:underline"
										>
											Nenhuma
										</button>
									</div>
								</div>
								<div className="max-h-48 overflow-y-auto rounded border border-border p-2">
									{activities.map((a) => (
										<label key={a.id} className="flex cursor-pointer items-center gap-2 py-1">
											<input
												type="checkbox"
												checked={selectedIds.has(a.id)}
												onChange={() => toggleActivity(a.id)}
												className="h-3.5 w-3.5 accent-primary"
											/>
											<span className="text-xs">
												<strong>{a.sport}</strong> — {a.level}
											</span>
										</label>
									))}
								</div>
							</div>
						)}

						<button
							type="button"
							onClick={() => setConfirmCreate(true)}
							disabled={seasonLoading || !seasonName}
							className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
						>
							{seasonLoading ? "A criar..." : "Criar época"}
						</button>
					</div>
				</section>
			</div>

			{/* Sports / Locations / Programs */}
			<section className="rounded-xl border border-border bg-white p-6 shadow-sm">
				<h2 className="mb-4 text-sm font-semibold text-gray-700">
					Modalidades, Locais e Programas
				</h2>
				<div className="grid grid-cols-1 gap-6 md:grid-cols-3">
					<EditableList
						title="Modalidades"
						items={sports}
						onAdd={async (name) => {
							await createSport(name);
							setSports(await fetchSports());
						}}
						onDelete={async (name) => {
							await deleteSport(name);
							setSports(await fetchSports());
						}}
						placeholder="Ex: Futsal"
						deleteWarning="Todas as atividades e inscrições associadas a esta modalidade serão eliminadas."
					/>
					<EditableList
						title="Locais"
						items={locations}
						onAdd={async (name) => {
							await createLocation(name);
							setLocations(await fetchLocations());
						}}
						onDelete={async (name) => {
							await deleteLocation(name);
							setLocations(await fetchLocations());
						}}
						placeholder="Ex: Pavilhão"
					/>
					<EditableList
						title="Programas"
						items={programs}
						onAdd={async (name) => {
							await createProgram(name);
							setPrograms(await fetchPrograms());
						}}
						onDelete={async (name) => {
							await deleteProgram(name);
							setPrograms(await fetchPrograms());
						}}
						placeholder="Ex: Regular"
					/>
				</div>
			</section>

			{/* Invite admin */}
			<section className="rounded-xl border border-border bg-white p-6 shadow-sm">
				<h2 className="mb-1 text-sm font-semibold text-gray-700">Administradores</h2>
				<p className="mb-4 text-xs text-text-light">
					Introduza o e-mail da pessoa a convidar. Se ainda não tiver conta, receberá um e-mail com
					as credenciais de acesso temporárias.
				</p>
				<div>
					<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor="invite-email">
						E-mail
					</label>
					<form onSubmit={handleInviteAdmin} className="flex flex-col gap-3 sm:flex-row">
						<input
							id="invite-email"
							type="email"
							required
							value={inviteEmail}
							onChange={(e) => setInviteEmail(e.target.value)}
							placeholder="nome@exemplo.com"
							className="form-input flex-1"
						/>
						<button
							type="submit"
							disabled={inviteLoading || !inviteEmail.trim()}
							className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white transition hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
						>
							{inviteLoading ? "A enviar..." : "Convidar administrador"}
						</button>
					</form>
				</div>
				{inviteMsg && (
					<div className="mt-3">
						<Feedback ok={inviteMsg.ok} text={inviteMsg.text} />
					</div>
				)}
			</section>

			{/* Cumulative discount dialog */}
			{showCumulativeDialog && (
				<CumulativeDialog
					form={form}
					onConfirm={(updated) => {
						setForm(updated);
						setShowCumulativeDialog(false);
					}}
					onClose={() => {
						if (!anyPairActive(form)) setShowCumulativeDialog(false);
						setShowCumulativeDialog(false);
					}}
				/>
			)}

			{/* Confirm create season dialog */}
			{confirmCreate && (
				<ConfirmDialog
					title="Criar época"
					message={`Tem a certeza que pretende criar a época "${seasonName}"?`}
					confirmLabel="Criar"
					loading={seasonLoading}
					onConfirm={handleCreateSeasonConfirmed}
					onCancel={() => setConfirmCreate(false)}
				/>
			)}

			{/* Confirm delete season dialog */}
			{confirmDelete && (
				<ConfirmDialog
					title="Eliminar época"
					message={`Tem a certeza que pretende eliminar a época "${confirmDelete.name}"? Esta ação não pode ser revertida.`}
					confirmLabel="Eliminar"
					variant="danger"
					loading={deleteLoading}
					onConfirm={handleDeleteSeasonConfirmed}
					onCancel={() => setConfirmDelete(null)}
				/>
			)}
		</div>
	);
}

// --- Dialogs ---

function ConfirmDialog({
	title,
	message,
	confirmLabel,
	variant = "primary",
	loading = false,
	onConfirm,
	onCancel,
}: Readonly<{
	title: string;
	message: string;
	confirmLabel: string;
	variant?: "primary" | "danger";
	loading?: boolean;
	onConfirm: () => void;
	onCancel: () => void;
}>) {
	const btnClass =
		variant === "danger"
			? "rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
			: "rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50 cursor-pointer";

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
			<div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
				<h3 className="font-heading text-lg font-semibold text-gray-800">{title}</h3>
				<p className="mt-3 text-sm text-text-light">{message}</p>
				<div className="mt-5 flex justify-end gap-3">
					<button
						type="button"
						onClick={onCancel}
						disabled={loading}
						className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
					>
						Cancelar
					</button>
					<button type="button" onClick={onConfirm} disabled={loading} className={btnClass}>
						{loading ? "A processar..." : confirmLabel}
					</button>
				</div>
			</div>
		</div>
	);
}

function CumulativeDialog({
	form,
	onConfirm,
	onClose,
}: Readonly<{
	form: AssociationSettings;
	onConfirm: (updated: AssociationSettings) => void;
	onClose: () => void;
}>) {
	const [local, setLocal] = useState({ ...form });

	function toggle(key: keyof AssociationSettings) {
		setLocal((prev) => ({ ...prev, [key]: !prev[key] }));
	}

	return (
		<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
			<div className="w-full max-w-sm rounded-xl bg-white p-6 shadow-lg">
				<h3 className="font-heading text-base font-semibold text-gray-800">
					Descontos cumulativos
				</h3>
				<p className="mt-1 text-xs text-text-light">
					Seleciona quais os descontos que se acumulam entre si.
				</p>
				<div className="mt-4 space-y-3">
					{PAIRS.map((p) => (
						<label key={p.key} className="flex cursor-pointer items-center gap-3">
							<input
								type="checkbox"
								checked={!!local[p.key]}
								onChange={() => toggle(p.key)}
								className="h-4 w-4 accent-primary"
							/>
							<span className="text-sm text-gray-800">{p.label}</span>
						</label>
					))}
				</div>
				<div className="mt-5 flex justify-end gap-3">
					<button
						type="button"
						onClick={onClose}
						className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
					>
						Cancelar
					</button>
					<button
						type="button"
						onClick={() => onConfirm(local)}
						className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
					>
						Confirmar
					</button>
				</div>
			</div>
		</div>
	);
}

// --- Helpers ---

function PercentField({
	id,
	label,
	value,
	onChange,
}: Readonly<{
	id: string;
	label: string;
	value: number;
	onChange: (v: number) => void;
}>) {
	return (
		<div>
			<label className="mb-1 block text-sm font-medium text-gray-800" htmlFor={id}>
				{label}
			</label>
			<input
				id={id}
				type="number"
				min={0}
				max={100}
				step={0.01}
				value={value}
				onChange={(e) => onChange(Number(e.target.value))}
				className="form-input w-32"
			/>
		</div>
	);
}

function Feedback({ ok, text }: Readonly<{ ok: boolean; text: string }>) {
	return (
		<div
			className={`rounded-lg border p-3 text-xs ${ok ? "border-green-300 bg-green-50 text-green-700" : "border-red-300 bg-red-50 text-red-700"}`}
		>
			{text}
		</div>
	);
}

function EditableList({
	title,
	items,
	onAdd,
	onDelete,
	placeholder,
	deleteWarning,
}: Readonly<{
	title: string;
	items: string[];
	onAdd: (name: string) => Promise<void>;
	onDelete: (name: string) => Promise<void>;
	placeholder: string;
	deleteWarning?: string;
}>) {
	const [newItem, setNewItem] = useState("");
	const [loading, setLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [confirmAdd, setConfirmAdd] = useState(false);
	const [confirmDeleteItem, setConfirmDeleteItem] = useState<string | null>(null);

	async function handleAddConfirmed() {
		setConfirmAdd(false);
		setLoading(true);
		setError(null);
		try {
			await onAdd(newItem.trim());
			setNewItem("");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao adicionar.");
		}
		setLoading(false);
	}

	async function handleDeleteConfirmed() {
		if (!confirmDeleteItem) return;
		const name = confirmDeleteItem;
		setConfirmDeleteItem(null);
		setError(null);
		try {
			await onDelete(name);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao eliminar.");
		}
	}

	return (
		<div>
			<h3 className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-light">
				{title}
			</h3>
			<div className="space-y-1 mb-3">
				{items.map((item) => (
					<div
						key={item}
						className="flex items-center justify-between rounded border border-border px-3 py-1.5"
					>
						<span className="text-sm text-gray-800">{item}</span>
						<button
							type="button"
							onClick={() => setConfirmDeleteItem(item)}
							className="text-xs text-red-500 hover:text-red-700 cursor-pointer"
							title="Eliminar"
						>
							✕
						</button>
					</div>
				))}
				{items.length === 0 && <p className="text-xs text-text-light">Nenhum item registado.</p>}
			</div>
			<form
				onSubmit={(e) => {
					e.preventDefault();
					if (newItem.trim()) setConfirmAdd(true);
				}}
				className="flex gap-2"
			>
				<input
					type="text"
					value={newItem}
					onChange={(e) => setNewItem(e.target.value)}
					placeholder={placeholder}
					className="form-input flex-1 text-sm"
				/>
				<button
					type="submit"
					disabled={loading || !newItem.trim()}
					className="rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-white hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
				>
					{loading ? "..." : "+"}
				</button>
			</form>
			{error && <p className="mt-1 text-xs text-red-600">{error}</p>}

			{confirmAdd && (
				<ConfirmDialog
					title={`Adicionar ${title.toLowerCase().slice(0, -1)}`}
					message={`Tem a certeza que pretende adicionar "${newItem.trim()}"?`}
					confirmLabel="Adicionar"
					loading={loading}
					onConfirm={handleAddConfirmed}
					onCancel={() => setConfirmAdd(false)}
				/>
			)}

			{confirmDeleteItem && (
				<ConfirmDialog
					title={`Eliminar ${title.toLowerCase().slice(0, -1)}`}
					message={
						deleteWarning
							? `Tem a certeza que pretende eliminar "${confirmDeleteItem}"? ${deleteWarning}`
							: `Tem a certeza que pretende eliminar "${confirmDeleteItem}"?`
					}
					confirmLabel="Eliminar"
					variant="danger"
					onConfirm={handleDeleteConfirmed}
					onCancel={() => setConfirmDeleteItem(null)}
				/>
			)}
		</div>
	);
}
