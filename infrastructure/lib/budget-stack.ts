import * as cdk from "aws-cdk-lib";
import * as budgets from "aws-cdk-lib/aws-budgets";
import * as ssm from "aws-cdk-lib/aws-ssm";
import type {Construct} from "constructs";

/**
 * Cost guardrails.
 *
 * AWS Budgets bills nothing for the first two budgets per account, so this stack
 * deliberately uses exactly two:
 *
 *  - an account-wide budget, which is the one that would actually catch a surprise
 *  - a CloudWatch-specific budget, since log ingestion is the line item most likely
 *    to grow quietly without anyone changing the architecture
 *
 * Adding a third would start costing $0.02/day, so prefer widening a filter over
 * creating another budget.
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

		// $2/month budget for CloudWatch costs
		new budgets.CfnBudget(this, "CloudWatchBudget", {
			budget: {
				budgetName: "adcca-cloudwatch-monthly",
				budgetType: "COST",
				timeUnit: "MONTHLY",
				budgetLimit: {
					amount: 2,
					unit: "USD",
				},
				costFilters: {
					Service: ["Amazon CloudWatch"],
				},
			},
			notificationsWithSubscribers: [actualCostAlert(80), actualCostAlert(100)],
		});
	}
}
