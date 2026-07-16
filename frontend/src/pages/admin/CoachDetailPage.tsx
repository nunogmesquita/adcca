import { useEffect, useMemo, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
	type CoachDetail,
	deleteCoach,
	fetchCoachById,
	fetchCoaches,
	type UpdateCoachRequest,
	updateCoach,
} from "../../api/admin";
import { validateCc, validateNif } from "../enrollment/enrollment.utils";

function buildFormFromCoach(c: CoachDetail): UpdateCoachRequest {
	return {
		name: c.name,
		birthDate: c.birthDate,
		specialities: c.specialities,
		phone: c.phone,
		email: c.email,
		nif: c.nif,
		cc: c.cc,
	};
}

export function CoachDetailPage() {
	const { id } = useParams<{ id: string }>();
	const navigate = useNavigate();
	const [coach, setCoach] = useState<CoachDetail | null>(null);
	const [loading, setLoading] = useState(true);
	const [editing, setEditing] = useState(false);
	const [saving, setSaving] = useState(false);
	const [deleting, setDeleting] = useState(false);
	const [showDeleteDialog, setShowDeleteDialog] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [form, setForm] = useState<UpdateCoachRequest | null>(null);
	const [allSpecialities, setAllSpecialities] = useState<string[]>([]);

	useEffect(() => {
		fetchCoaches()
			.then((coaches) => {
				const set = new Set<string>();
				for (const c of coaches) for (const s of c.specialities) set.add(s);
				setAllSpecialities([...set].sort((a, b) => a.localeCompare(b, "pt")));
			})
			.catch(() => {});
	}, []);

	const availableToAdd = useMemo(
		() => allSpecialities.filter((s) => !(form?.specialities ?? []).includes(s)),
		[allSpecialities, form?.specialities],
	);

	useEffect(() => {
		if (!id) return;
		setLoading(true);
		fetchCoachById(id)
			.then((data) => {
				setCoach(data);
				setForm(buildFormFromCoach(data));
			})
			.catch(() => setError("Treinador não encontrado."))
			.finally(() => setLoading(false));
	}, [id]);

	function hasValidationErrors(): boolean {
		if (!form) return true;
		if (form.phone && !/^9\d{8}$/.test(form.phone)) return true;
		if (form.nif && !validateNif(form.nif)) return true;
		if (form.cc && !validateCc(form.cc)) return true;
		if (form.email && !/^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(form.email))
			return true;
		return false;
	}

	async function handleSave() {
		if (!id || !form) return;
		if (hasValidationErrors()) {
			setError("Existem campos com erros de validação.");
			return;
		}
		setSaving(true);
		setError(null);
		try {
			const cleaned: UpdateCoachRequest = {
				...form,
				birthDate: form.birthDate || null,
				phone: form.phone || null,
				email: form.email || null,
				nif: form.nif || null,
				cc: form.cc || null,
			};
			const updated = await updateCoach(id, cleaned);
			setCoach(updated);
			setForm(buildFormFromCoach(updated));
			setEditing(false);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao guardar.");
		} finally {
			setSaving(false);
		}
	}

	function handleCancel() {
		if (coach) setForm(buildFormFromCoach(coach));
		setEditing(false);
		setError(null);
	}

	async function handleDelete() {
		if (!id) return;
		setDeleting(true);
		try {
			await deleteCoach(id);
			navigate("/admin/equipa-tecnica");
		} catch (err) {
			setError(err instanceof Error ? err.message : "Erro ao eliminar.");
			setDeleting(false);
			setShowDeleteDialog(false);
		}
	}

	function addSpeciality(s: string) {
		if (!s || !form) return;
		if (!(form.specialities ?? []).includes(s)) {
			setForm({ ...form, specialities: [...(form.specialities ?? []), s] });
		}
	}

	function removeSpeciality(s: string) {
		if (!form) return;
		setForm({ ...form, specialities: (form.specialities ?? []).filter((x) => x !== s) });
	}

	if (loading) return <p className="text-sm text-text-light">A carregar...</p>;

	if (error && !coach) {
		return (
			<div>
				<button
					type="button"
					onClick={() => navigate("/admin/equipa-tecnica")}
					className="mb-4 text-sm text-primary hover:underline cursor-pointer"
				>
					← Voltar à equipa técnica
				</button>
				<p className="text-sm text-red-600">{error}</p>
			</div>
		);
	}

	if (!coach || !form) return null;

	return (
		<div className="max-w-4xl">
			{/* Back + Actions */}
			<div className="flex items-center justify-between mb-6">
				<button
					type="button"
					onClick={() => navigate("/admin/equipa-tecnica")}
					className="text-sm text-primary hover:underline cursor-pointer"
				>
					← Voltar à equipa técnica
				</button>
				{!editing ? (
					<div className="flex gap-2">
						<button
							type="button"
							onClick={() => setEditing(true)}
							className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark cursor-pointer"
						>
							Editar
						</button>
						<button
							type="button"
							onClick={() => setShowDeleteDialog(true)}
							className="rounded-lg border border-red-300 px-4 py-2 text-sm font-semibold text-red-600 hover:bg-red-50 cursor-pointer"
						>
							Eliminar
						</button>
					</div>
				) : (
					<div className="flex gap-2">
						<button
							type="button"
							onClick={handleCancel}
							className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text-light hover:text-text cursor-pointer"
						>
							Cancelar
						</button>
						<button
							type="button"
							onClick={handleSave}
							disabled={saving}
							className="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-dark disabled:opacity-50 cursor-pointer"
						>
							{saving ? "A guardar..." : "Guardar"}
						</button>
					</div>
				)}
			</div>

			{error && <p className="mb-4 text-sm text-red-600">{error}</p>}

			{/* Header */}
			<div className="flex items-start gap-6 mb-8">
				<div className="h-24 w-24 shrink-0 rounded-full bg-gray-200 flex items-center justify-center text-2xl font-semibold text-gray-500">
					{coach.name.charAt(0)}
				</div>
				<div>
					<h1 className="text-2xl font-semibold text-gray-800">{coach.name}</h1>
					{coach.specialities.length > 0 && (
						<div className="mt-2 flex flex-wrap gap-1">
							{coach.specialities.map((s) => (
								<span
									key={s}
									className="rounded bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary"
								>
									{s}
								</span>
							))}
						</div>
					)}
				</div>
			</div>

			{/* Personal Info */}
			<Section title="Dados pessoais">
				<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
					<Field
						label="Nome"
						value={form.name}
						required
						editing={editing}
						onChange={(v) => setForm({ ...form, name: v })}
					/>
					<Field
						label="Data de nascimento"
						value={form.birthDate ?? ""}
						type="date"
						editing={editing}
						onChange={(v) => setForm({ ...form, birthDate: v || null })}
					/>
					<Field
						label="Contacto"
						value={form.phone ?? ""}
						digitsOnly
						editing={editing}
						onChange={(v) => setForm({ ...form, phone: v || null })}
						maxLength={9}
						validate={(v) => /^9\d{8}$/.test(v)}
						errorMessage="Contacto inválido (9 dígitos, começando por 9)"
					/>
					<Field
						label="Email"
						value={form.email ?? ""}
						type="email"
						editing={editing}
						onChange={(v) => setForm({ ...form, email: v || null })}
						validate={(v) => /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(v)}
						errorMessage="Email inválido"
					/>
					<Field
						label="NIF"
						value={form.nif ?? ""}
						digitsOnly
						editing={editing}
						onChange={(v) => setForm({ ...form, nif: v || null })}
						maxLength={9}
						validate={validateNif}
						errorMessage="NIF inválido"
					/>
					<Field
						label="CC"
						value={form.cc ?? ""}
						editing={editing}
						onChange={(v) => setForm({ ...form, cc: v || null })}
						maxLength={13}
						validate={validateCc}
						errorMessage="N.º CC inválido"
					/>
				</div>
			</Section>

			{/* Specialities */}
			<Section title="Desportos">
				{!editing ? (
					(form.specialities ?? []).length === 0 ? (
						<p className="text-sm text-text-light">Sem desportos registados.</p>
					) : (
						<div className="flex flex-wrap gap-2">
							{(form.specialities ?? []).map((s) => (
								<span
									key={s}
									className="rounded bg-primary/10 px-2 py-1 text-sm font-medium text-primary"
								>
									{s}
								</span>
							))}
						</div>
					)
				) : (
					<div className="space-y-3">
						<div className="flex flex-wrap gap-2">
							{(form.specialities ?? []).map((s) => (
								<span
									key={s}
									className="flex items-center gap-1 rounded bg-primary/10 px-2 py-1 text-sm font-medium text-primary"
								>
									{s}
									<button
										type="button"
										onClick={() => removeSpeciality(s)}
										className="ml-1 text-primary/60 hover:text-red-500 cursor-pointer"
									>
										×
									</button>
								</span>
							))}
						</div>
						<div className="flex gap-2">
							<select
								value=""
								onChange={(e) => addSpeciality(e.target.value)}
								className="rounded border border-border bg-white px-3 py-1.5 text-sm focus:border-primary focus:outline-none"
								disabled={availableToAdd.length === 0}
							>
								<option value="">
									{availableToAdd.length === 0
										? "Sem mais especialidades"
										: "Adicionar especialidade..."}
								</option>
								{availableToAdd.map((s) => (
									<option key={s} value={s}>
										{s}
									</option>
								))}
							</select>
						</div>
					</div>
				)}
			</Section>
			{showDeleteDialog && (
				<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
					<div className="w-full max-w-md rounded-xl bg-white p-6 shadow-lg">
						<h3 className="font-heading text-lg font-semibold text-gray-800">Eliminar treinador</h3>
						<p className="mt-3 text-sm text-text-light">
							Tem a certeza que pretende eliminar o treinador <strong>{coach.name}</strong>?
						</p>
						<div className="mt-5 flex justify-end gap-3">
							<button
								type="button"
								onClick={() => setShowDeleteDialog(false)}
								className="rounded-lg border border-border px-4 py-2 text-sm font-medium text-text hover:bg-bg-light cursor-pointer"
							>
								Cancelar
							</button>
							<button
								type="button"
								onClick={handleDelete}
								disabled={deleting}
								className="rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
							>
								{deleting ? "A eliminar..." : "Eliminar"}
							</button>
						</div>
					</div>
				</div>
			)}
		</div>
	);
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
	return (
		<div className="mb-8">
			<h2 className="text-lg font-semibold text-gray-800 mb-4 pb-2 border-b border-border">
				{title}
			</h2>
			{children}
		</div>
	);
}

function Field({
	label,
	value,
	type = "text",
	required,
	digitsOnly,
	editing,
	onChange,
	maxLength,
	validate,
	errorMessage,
}: {
	label: string;
	value: string;
	type?: string;
	required?: boolean;
	digitsOnly?: boolean;
	editing: boolean;
	onChange: (value: string) => void;
	maxLength?: number;
	validate?: (v: string) => boolean;
	errorMessage?: string;
}) {
	if (!editing) {
		return (
			<div>
				<p className="text-xs font-medium text-text-light mb-1">{label}</p>
				<p className="text-sm text-gray-800">
					{type === "date" && value ? new Date(value).toLocaleDateString("pt-PT") : value || "—"}
				</p>
			</div>
		);
	}

	const showError = value && validate && !validate(value);

	return (
		<div>
			<label className="text-xs font-medium text-text-light mb-1 block">
				{label}
				{required && <span className="text-primary ml-0.5">*</span>}
				<input
					type={type}
					value={value}
					onChange={(e) =>
						onChange(digitsOnly ? e.target.value.replace(/\D/g, "") : e.target.value)
					}
					inputMode={digitsOnly ? "numeric" : undefined}
					maxLength={maxLength}
					className={`mt-1 w-full rounded border bg-white px-3 py-1.5 text-sm font-normal text-gray-800 focus:border-primary focus:outline-none ${showError ? "border-red-400" : "border-border"}`}
				/>
			</label>
			{showError && errorMessage && (
				<span className="mt-1 block text-xs text-red-500">{errorMessage}</span>
			)}
		</div>
	);
}
