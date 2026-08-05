import * as cdk from "aws-cdk-lib";
import * as budgets from "aws-cdk-lib/aws-budgets";
import * as ssm from "aws-cdk-lib/aws-ssm";
import type { Construct } from "constructs";

export class BudgetStack extends cdk.Stack {
	constructor(scope: Construct, id: string, props?: cdk.StackProps) {
		super(scope, id, props);

		// Notification email from Parameter Store (created manually)
		const notificationEmail = ssm.StringParameter.valueForStringParameter(
			this,
			"/adcca/notification-email",
		);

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
			notificationsWithSubscribers: [
				{
					notification: {
						notificationType: "ACTUAL",
						comparisonOperator: "GREATER_THAN",
						threshold: 80,
						thresholdType: "PERCENTAGE",
					},
					subscribers: [
						{
							subscriptionType: "EMAIL",
							address: notificationEmail,
						},
					],
				},
				{
					notification: {
						notificationType: "ACTUAL",
						comparisonOperator: "GREATER_THAN",
						threshold: 100,
						thresholdType: "PERCENTAGE",
					},
					subscribers: [
						{
							subscriptionType: "EMAIL",
							address: notificationEmail,
						},
					],
				},
			],
		});
	}
}
