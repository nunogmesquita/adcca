import { useEffect, useState } from "react";
import { type FinancialDashboard, fetchFinancialDashboard } from "@/api/dashboard";
import { DashboardCards } from "./components/DashboardCards";
import { RevenueChart } from "./components/RevenueChart";
import { SportBreakdown } from "./components/SportBreakdown";
import { TopDebtors } from "./components/TopDebtors";

export function FinancialDashboardPage() {
	const [data, setData] = useState<FinancialDashboard | null>(null);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);

	useEffect(() => {
		fetchFinancialDashboard()
			.then(setData)
			.catch((err) => setError(err.message))
			.finally(() => setLoading(false));
	}, []);

	if (loading) {
		return <p className="text-sm text-text-light p-6">A carregar dados financeiros...</p>;
	}

	if (error) {
		return <p className="text-sm text-red-600 p-6">{error}</p>;
	}

	if (!data) return null;

	return (
		<div className="space-y-6 p-6">
			<h1 className="text-2xl font-semibold text-gray-800">Painel Financeiro</h1>
			<DashboardCards data={data} />
			<div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
				<RevenueChart data={data.revenuePerMonth} />
				<SportBreakdown data={data.revenuePerSport} />
			</div>
			<TopDebtors debtors={data.topDebtors} />
		</div>
	);
}
