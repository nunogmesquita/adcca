import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import * as rds from "aws-cdk-lib/aws-rds";
import type { Construct } from "constructs";

export interface DatabaseStackProps extends cdk.StackProps {
	vpc: ec2.Vpc;
	securityGroup: ec2.SecurityGroup;
}

export class DatabaseStack extends cdk.Stack {
	public readonly dbInstance: rds.DatabaseInstance;

	constructor(scope: Construct, id: string, props: DatabaseStackProps) {
		super(scope, id, props);

		this.dbInstance = new rds.DatabaseInstance(this, "PostgresInstance", {
			engine: rds.DatabaseInstanceEngine.postgres({
				version: rds.PostgresEngineVersion.VER_16,
			}),
			instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MICRO),
			vpc: props.vpc,
			vpcSubnets: {
				subnetType: ec2.SubnetType.PRIVATE_ISOLATED,
			},
			securityGroups: [props.securityGroup],
			databaseName: "adcca",
			credentials: rds.Credentials.fromGeneratedSecret("adcca_admin", {
				secretName: "adcca/db-credentials",
			}),
			allocatedStorage: 20,
			maxAllocatedStorage: 50,
			storageType: rds.StorageType.GP3,
			multiAz: false,
			// 7-day automated backups: this is the recovery window for a bad
			// auto-applied Flyway migration (migrations run on every deploy with no
			// pre-migrate snapshot), via point-in-time restore.
			backupRetention: cdk.Duration.days(7),
			deletionProtection: true,
			removalPolicy: cdk.RemovalPolicy.RETAIN,
			publiclyAccessible: false,
		});

		// Output the secret ARN for reference
		new cdk.CfnOutput(this, "DbSecretArn", {
			// biome-ignore lint/style/noNonNullAssertion: secret is always defined when using fromGeneratedSecret
			value: this.dbInstance.secret!.secretArn,
			description: "ARN of the database credentials secret",
		});
	}
}
