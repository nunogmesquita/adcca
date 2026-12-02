import * as cdk from "aws-cdk-lib";
import * as iam from "aws-cdk-lib/aws-iam";
import * as s3 from "aws-cdk-lib/aws-s3";
import type { Construct } from "constructs";

/** The key prefix of team gallery files; the backend's DocumentService.GALLERY_PREFIX. */
export const GALLERY_PREFIX = "galeria-media";

/** The documents bucket's name in [account]; the frontend stack imports it by this name. */
export const documentsBucketName = (account: string) => `adcca-documents-${account}`;

export interface StorageStackProps extends cdk.StackProps {
	/** The SPA origin (cdk.json `frontendUrl`): the only origin allowed to PUT/GET via presigned URLs. */
	frontendUrl: string;
}

export class StorageStack extends cdk.Stack {
	public readonly documentsBucket: s3.Bucket;

	constructor(scope: Construct, id: string, props: StorageStackProps) {
		super(scope, id, props);

		this.documentsBucket = new s3.Bucket(this, "DocumentsBucket", {
			bucketName: documentsBucketName(this.account),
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
				{
					// The backend tags every gallery upload PENDING and removes the tag on confirm,
					// so a photo or video whose page closed mid-upload is gone a day later.
					id: "cleanup-pending-gallery-uploads",
					prefix: `${GALLERY_PREFIX}/`,
					expiration: cdk.Duration.days(1),
					tagFilters: { status: "PENDING" },
					enabled: true,
				},
			],
		});

		// Pull-request CI runs PR code with the read-only diff role, which may assume the CDK lookup
		// role (ReadOnlyAccess). SSE-S3 objects need no KMS grant, so without this deny any PR could
		// read every citizen card, medical exam and criminal record. Neither role needs the files.
		this.documentsBucket.addToResourcePolicy(
			new iam.PolicyStatement({
				sid: "DenyPullRequestRoles",
				effect: iam.Effect.DENY,
				principals: [new iam.AnyPrincipal()],
				actions: ["s3:GetObject*", "s3:ListBucket*"],
				resources: [this.documentsBucket.bucketArn, this.documentsBucket.arnForObjects("*")],
				conditions: {
					ArnLike: {
						"aws:PrincipalArn": [
							`arn:aws:iam::${this.account}:role/cdk-*-lookup-role-*`,
							`arn:aws:iam::${this.account}:role/adcca-github-diff`,
						],
					},
				},
			}),
		);

		// The site's CloudFront serves the team gallery (galeria-media/*) straight from this bucket,
		// so parents' downloads use CloudFront's free tier. Only that prefix, and only through a
		// distribution of this account (the frontend stack's; naming it here would make the two
		// stacks depend on each other). Every other document stays reachable only by presigned link.
		this.documentsBucket.addToResourcePolicy(
			new iam.PolicyStatement({
				sid: "GalleryThroughCloudFront",
				principals: [new iam.ServicePrincipal("cloudfront.amazonaws.com")],
				actions: ["s3:GetObject"],
				resources: [this.documentsBucket.arnForObjects(`${GALLERY_PREFIX}/*`)],
				conditions: {
					StringLike: { "AWS:SourceArn": `arn:aws:cloudfront::${this.account}:distribution/*` },
				},
			}),
		);

		new cdk.CfnOutput(this, "DocumentsBucketName", {
			value: this.documentsBucket.bucketName,
			description: "S3 bucket for athlete/parent/coach documents",
		});
	}
}
