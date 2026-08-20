import { useAuth } from "@/auth/AuthContext";

export function CoachDashboard() {
	const { user } = useAuth();

	return (
		<div>
			<h1 className="font-heading text-2xl font-semibold text-gray-800">
				Bem-vindo{user?.name ? `, ${user.name}` : ""}
			</h1>
			<p className="mt-1 text-sm text-text-light">
				Painel do treinador — consulte os seus atletas, equipas e horários.
			</p>

			<div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
				<DashboardCard
					title="Atletas"
					description="Consultar os atletas inscritos nas suas atividades"
					to="/treinador/atletas"
				/>
				<DashboardCard
					title="Minhas Equipas"
					description="Ver e gerir as suas equipas e convocatórias"
					to="/treinador/equipas"
				/>
				<DashboardCard
					title="Horários"
					description="Consultar os horários das suas atividades"
					to="/treinador/horarios"
				/>
			</div>
		</div>
	);
}

function DashboardCard({
	title,
	description,
	to,
}: Readonly<{ title: string; description: string; to: string }>) {
	return (
		<a
			href={to}
			className="block rounded-xl border border-border bg-white p-6 shadow-sm transition hover:border-primary/50 hover:shadow-md"
		>
			<h2 className="text-lg font-semibold text-gray-800">{title}</h2>
			<p className="mt-1 text-sm text-text-light">{description}</p>
		</a>
	);
}
