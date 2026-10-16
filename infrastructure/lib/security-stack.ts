import * as cdk from "aws-cdk-lib";
import * as cloudtrail from "aws-cdk-lib/aws-cloudtrail";
import * as s3 from "aws-cdk-lib/aws-s3";
import type { Construct } from "constructs";

/**
 * Account-level audit trail and security alerts.
 *
 * Everything here is free or costs cents: the first copy of management events on a trail is
 * free, EventBridge ingests AWS management events for free, and IAM Access Analyzer's
 * external-access analysis has no charge. The only billed line is the S3 storage and PUTs for
 * the trail's own log files.
 */
export class SecurityStack extends cdk.Stack {
	constructor(scope: Construct, id: string, props?: cdk.StackProps) {
		super(scope, id, props);

		// Citizen-card and medical-exam handling makes "who changed what in the account" worth a
		// year of history; the console's Event History only keeps 90 days.
		const trailBucket = new s3.Bucket(this, "TrailBucket", {
			bucketName: `adcca-cloudtrail-${this.account}`,
			blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
			encryption: s3.BucketEncryption.S3_MANAGED,
			enforceSSL: true,
			// Audit evidence must survive a stack deletion.
			removalPolicy: cdk.RemovalPolicy.RETAIN,
			lifecycleRules: [{ id: "expire-after-a-year", expiration: cdk.Duration.days(365), enabled: true }],
		});

		// Management events only: that is the free copy. Data events (S3 object reads, Lambda
		// invokes) and CloudWatch Logs delivery are billed, so they stay off.
		new cloudtrail.Trail(this, "Trail", {
			trailName: "adcca-management-events",
			bucket: trailBucket,
			isMultiRegionTrail: true,
			includeGlobalServiceEvents: true,
			managementEvents: cloudtrail.ReadWriteType.ALL,
			enableFileValidation: true,
		});
	}
}
