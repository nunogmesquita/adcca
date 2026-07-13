import * as cdk from "aws-cdk-lib";
import * as ec2 from "aws-cdk-lib/aws-ec2";
import type { Construct } from "constructs";

export class NetworkStack extends cdk.Stack {
	public readonly vpc: ec2.Vpc;
	public readonly dbSecurityGroup: ec2.SecurityGroup;

	constructor(scope: Construct, id: string, props?: cdk.StackProps) {
		super(scope, id, props);

		// VPC with 2 AZs, public + private subnets (no NAT gateway to save costs)
		this.vpc = new ec2.Vpc(this, "Vpc", {
			vpcName: "adcca-vpc",
			maxAzs: 2,
			natGateways: 0,
			subnetConfiguration: [
				{
					name: "public",
					subnetType: ec2.SubnetType.PUBLIC,
					cidrMask: 24,
				},
				{
					name: "isolated",
					subnetType: ec2.SubnetType.PRIVATE_ISOLATED,
					cidrMask: 24,
				},
			],
		});

		// Security group for the database
		this.dbSecurityGroup = new ec2.SecurityGroup(this, "DbSecurityGroup", {
			vpc: this.vpc,
			securityGroupName: "adcca-db-sg",
			description: "Allow PostgreSQL access from App Runner",
			allowAllOutbound: false,
		});
	}
}
