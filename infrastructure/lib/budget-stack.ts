import * as cdk from "aws-cdk-lib";
import * as budgets from "aws-cdk-lib/aws-budgets";
import * as ssm from "aws-cdk-lib/aws-ssm";
import type { Construct } from "constructs";

/**
 * Cost guardrails.
 *
 * AWS Budgets bills nothing for the first two budgets per account, and one of those
 * two slots is already taken by the "My Zero-Spend Budget" that AWS creates
 * automatically. That one is worth keeping: it fires on the first real charge, which
 * is the earliest possible warning that the account's promotional credits have run
 * out. So this stack defines exactly one budget, the account-wide limit.
 *
 * Anything beyond that costs $0.02/day, so widen this budget's scope rather than
 * adding another one.
 */
export class BudgetStack extends cdk.Stack {
	constructor(scope: Construct, id: string, props?: cdk.StackProps) {
		super(scope, id, props);

		// Notification email from Parameter Store (created manually): the maintainer, like every other
		// alarm and alert. Budget emails need no confirmation click, unlike SNS subscriptions.
		const alertEmail = ssm.StringParameter.valueForStringParameter(this, "/adcca/alert-email");

		const emailSubscribers = [
			{
				subscriptionType: "EMAIL",
				address: alertEmail,
			},
		];

		const actualCostAlert = (threshold: number) => ({
			notification: {
				notificationType: "ACTUAL",
				comparisonOperator: "GREATER_THAN",
				threshold,
				thresholdType: "PERCENTAGE",
			},
			subscribers: emailSubscribers,
		});

		const forecastedCostAlert = (threshold: number) => ({
			notification: {
				notificationType: "FORECASTED",
				comparisonOperator: "GREATER_THAN",
				threshold,
				thresholdType: "PERCENTAGE",
			},
			subscribers: emailSubscribers,
		});

		// Account-wide budget.
		//
		// Steady-state spend is roughly $30/month (one EC2 instance, one RDS instance,
		// a public IPv4 address, and change). $50 leaves headroom for a normal month
		// while still alerting well before a runaway becomes expensive. The FORECASTED
		// alert is the useful one: it fires partway through the month, while there is
		// still time to act.
		new budgets.CfnBudget(this, "AccountBudget", {
			budget: {
				// Renamed from "adcca-account-monthly" when the subscriber changed: CloudFormation replaces a
				// budget whenever its notifications change, and a replacement with the same fixed name
				// fails (or deletes the new budget when it cleans up the old one). A new name makes it a
				// plain create-then-delete. Keep the name on later changes unless the subscribers change.
				budgetName: "adcca-monthly-budget",
				budgetType: "COST",
				timeUnit: "MONTHLY",
				budgetLimit: {
					amount: 50,
					unit: "USD",
				},
			},
			notificationsWithSubscribers: [
				actualCostAlert(50),
				actualCostAlert(80),
				actualCostAlert(100),
				forecastedCostAlert(100),
			],
		});
	}
}
