import * as cdk from "aws-cdk-lib";
import type * as iam from "aws-cdk-lib/aws-iam";
import * as s3 from "aws-cdk-lib/aws-s3";
import type { Construct } from "constructs";

export interface StorageStackProps extends cdk.StackProps {
	/** The SPA origin (cdk.json `frontendUrl`): the only origin allowed to PUT/GET via presigned URLs. */
	frontendUrl: string;
}

export class StorageStack extends cdk.Stack {
	public readonly documentsBucket: s3.Bucket;

	constructor(scope: Construct, id: string, props: StorageStackProps) {
		super(scope, id, props);

		this.documentsBucket = new s3.Bucket(this, "DocumentsBucket", {
			bucketName: `adcca-documents-${this.account}`,
			blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
			encryption: s3.BucketEncryption.S3_MANAGED,
			enforceSSL: true,
			// Citizen cards, medical exams and criminal records: an overwrite or delete through
			// the backend must be recoverable. Old versions expire after 30 days.
			versioned: true,
			removalPolicy: cdk.RemovalPolicy.RETAIN,
			cors: [
				{
					allowedMethods: [s3.HttpMethods.PUT, s3.HttpMethods.GET],
					allowedOrigins: [props.frontendUrl.replace(/\/$/, "")],
					allowedHeaders: ["*"],
					maxAge: 3600,
				},
			],
			lifecycleRules: [
				{
					id: "expire-old-versions",
					noncurrentVersionExpiration: cdk.Duration.days(30),
					enabled: true,
				},
				{
					id: "cleanup-pending-uploads",
					prefix: "documents/",
					expiration: cdk.Duration.days(1),
					tagFilters: { status: "PENDING" },
					enabled: true,
				},
			],
		});

		new cdk.CfnOutput(this, "DocumentsBucketName", {
			value: this.documentsBucket.bucketName,
			description: "S3 bucket for athlete/parent/coach documents",
		});

		new cdk.CfnOutput(this, "DocumentsBucketArn", {
			value: this.documentsBucket.bucketArn,
			description: "ARN of documents bucket",
		});
	}

	/**
	 * Grant the backend role read/write access to the documents bucket.
	 */
	grantBackendAccess(role: iam.IRole): void {
		this.documentsBucket.grantReadWrite(role);
	}
}
