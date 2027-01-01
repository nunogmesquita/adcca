import * as cdk from "aws-cdk-lib";
import * as backup from "aws-cdk-lib/aws-backup";
import * as events from "aws-cdk-lib/aws-events";
import * as targets from "aws-cdk-lib/aws-events-targets";
import * as iam from "aws-cdk-lib/aws-iam";
import type * as rds from "aws-cdk-lib/aws-rds";
import * as s3 from "aws-cdk-lib/aws-s3";
import type * as sns from "aws-cdk-lib/aws-sns";
import type { Construct } from "constructs";
import { documentsBucketName } from "./storage-stack.ts";

/** How long each copy is kept, and the least the lock accepts. */
const KEPT = cdk.Duration.days(35);

export interface BackupStackProps extends cdk.StackProps {
	database: rds.IDatabaseInstance;
	/** Told when a copy fails. */
	alertsTopic: sns.ITopic;
}

/**
 * A daily copy of the database and the documents that nobody can delete, so that whoever gets into
 * the AWS account cannot destroy the data along with its other backups (RDS's own, the pre-deploy
 * snapshots and the bucket's old versions, which an administrator can all delete).
 *
 * The lock is in compliance mode. For the first 14 days it can still be removed or changed; after
 * that not even the root account or AWS can loosen it or delete a copy before its 35 days. Changing
 * the retention from then on takes a new vault beside this one. What a person's erasure means for
 * these copies is in docs/production.md.
 */
export class BackupStack extends cdk.Stack {
	constructor(scope: Construct, id: string, props: BackupStackProps) {
		super(scope, id, props);

		const vault = new backup.BackupVault(this, "LockedVault", {
			backupVaultName: "adcca-locked",
			lockConfiguration: {
				minRetention: KEPT,
				// A day more, since CDK wants it above the minimum. Without a maximum, one copy made by
				// mistake with no end date could never be deleted.
				maxRetention: cdk.Duration.days(36),
				changeableFor: cdk.Duration.days(14),
			},
			// Kept if the stack goes; removed only if its very first deploy fails, so a retry can create it.
			removalPolicy: cdk.RemovalPolicy.RETAIN_ON_UPDATE_OR_DELETE,
		});

		const plan = new backup.BackupPlan(this, "DailyPlan", {
			backupPlanName: "adcca-daily-locked",
			backupVault: vault,
			backupPlanRules: [
				new backup.BackupPlanRule({
					ruleName: "daily",
					// 04:00 UTC: after RDS's own backup (01:23) and maintenance (Friday 02:10) windows, near
					// which AWS refuses to copy the database, and before the morning's scheduled jobs.
					scheduleExpression: events.Schedule.cron({ hour: "4", minute: "0" }),
					startWindow: cdk.Duration.hours(1),
					completionWindow: cdk.Duration.hours(8),
					deleteAfter: KEPT,
				}),
			],
		});
		const managed = (name: string) =>
			iam.ManagedPolicy.fromAwsManagedPolicyName(`service-role/AWSBackupServiceRolePolicyFor${name}`);
		plan.addSelection("DatabaseAndDocuments", {
			backupSelectionName: "adcca-database-and-documents",
			resources: [
				backup.BackupResource.fromRdsDatabaseInstance(props.database),
				// By name, not a cross-stack reference: an export would pin the storage stack to this one.
				backup.BackupResource.fromArn(
					s3.Bucket.fromBucketName(this, "DocumentsBucket", documentsBucketName(this.account)).bucketArn,
				),
			],
			role: new iam.Role(this, "BackupRole", {
				roleName: "adcca-backup",
				description: "Lets AWS Backup copy the ADCCA database and documents",
				assumedBy: new iam.ServicePrincipal("backup.amazonaws.com"),
				managedPolicies: [
					managed("Backup"),
					iam.ManagedPolicy.fromAwsManagedPolicyName("AWSBackupServiceRolePolicyForS3Backup"),
				],
			}),
			// The role has it already.
			disableDefaultBackupPolicy: true,
		});

		// Used by hand only, to bring a copy back (runbook in docs/production.md): the daily job cannot
		// write to the live data.
		new iam.Role(this, "RestoreRole", {
			roleName: "adcca-backup-restore",
			description: "Lets AWS Backup restore an ADCCA copy, started by hand",
			assumedBy: new iam.ServicePrincipal("backup.amazonaws.com"),
			managedPolicies: [
				managed("Restores"),
				iam.ManagedPolicy.fromAwsManagedPolicyName("AWSBackupServiceRolePolicyForS3Restore"),
			],
		});

		// Without AWS's own reason: EventBridge does not escape it, and a quote inside it would stop the
		// email from being sent.
		new events.Rule(this, "CopyFailedRule", {
			ruleName: "adcca-locked-copy-failed",
			description: "A daily locked copy did not finish",
			eventPattern: {
				source: ["aws.backup"],
				detailType: ["Backup Job State Change"],
				detail: { state: ["FAILED", "ABORTED", "EXPIRED", "PARTIAL"] },
			},
			targets: [
				new targets.SnsTopic(props.alertsTopic, {
					// Each line on its own: a line break inside a text would reach the email as "\n".
					message: events.RuleTargetInput.fromMultilineText(
						`A cópia de segurança de hoje não ficou completa (${events.EventField.fromPath("$.detail.state")}).\n` +
							`De: ${events.EventField.fromPath("$.detail.resourceArn")}\n` +
							`O motivo está em https://${this.region}.console.aws.amazon.com/backup/home?region=${this.region}, ` +
							`em Jobs, no trabalho ${events.EventField.fromPath("$.detail.backupJobId")}.`,
					),
				}),
			],
		});
	}
}
