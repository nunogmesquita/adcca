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

		// Notification email from Parameter Store (created manually)
		const notificationEmail = ssm.StringParameter.valueForStringParameter(this, "/adcca/notification-email");

		const emailSubscribers = [
			{
				subscriptionType: "EMAIL",
				address: notificationEmail,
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
				budgetName: "adcca-account-monthly",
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
