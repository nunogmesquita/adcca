import { useEffect, useState } from "react";
import { fetchAdminEnrollments } from "../../api/admin";

export function AdminDashboard() {
	const [enrollmentCount, setEnrollmentCount] = useState<number | null>(null);

	useEffect(() => {
		fetchAdminEnrollments()
			.then((data) => setEnrollmentCount(data.length))
			.catch(() => setEnrollmentCount(0));
	}, []);

	return (
		<div>
			<h1 className="font-heading text-2xl font-semibold text-gray-800">Dashboard</h1>
			<p className="mt-1 text-sm text-text-light">Visão geral da época 2026/2027</p>

			<div className="mt-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
				<StatCard
					label="Inscrições"
					value={enrollmentCount !== null ? String(enrollmentCount) : "..."}
				/>
			</div>
		</div>
	);
}

function StatCard({ label, value }: { label: string; value: string }) {
	return (
		<div className="rounded-xl border border-border bg-white p-5">
			<p className="text-xs font-medium uppercase tracking-wider text-text-light">{label}</p>
			<p className="mt-1 text-3xl font-bold text-gray-800">{value}</p>
		</div>
	);
}
