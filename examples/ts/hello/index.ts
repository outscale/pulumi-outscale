import * as pulumi from "@pulumi/pulumi";
import * as outscale from "@outscale/pulumi-outscale";
import * as cloudinit from "@pulumi/cloudinit";
import { readFileSync } from "fs";

const config = new pulumi.Config();
const subregionName = outscale.getSubregionsOutput().subregions[0].subregionName;
const script = readFileSync("./hello_startup.sh", "utf-8");

// Get the latest Outscale image
const images = outscale.getImagesOutput({
    filters: [
        {
            name: "account_aliases",
            values: ["Outscale"],
        },
        {
            name: "image_names",
            values: ["Ubuntu*", "RockyLinux*"],
        },
    ],
});

const imageId = config.get("imageId") || images.images[0].imageId;

// Use stack name to generate deterministic but unique keypair name
const stackName = pulumi.getStack();
const keypairName = `hello-kp-${stackName}`;

new outscale.Keypair("hello", {
    keypairName: keypairName,
});

const public_ip = new outscale.PublicIp("hello", {});

const security_group = new outscale.SecurityGroup("hello", {
    description: "test security group",
});

const security_group_rule_ssh = new outscale.SecurityGroupRule("hello-sg-ssh", {
    flow: "Inbound",
    securityGroupId: security_group.id,
    fromPortRange: 22,
    toPortRange: 22,
    ipProtocol: "tcp",
    ipRange: "0.0.0.0/0",
});

const security_group_rule_http = new outscale.SecurityGroupRule(
    "hello-sg-http",
    {
        flow: "Inbound",
        securityGroupId: security_group.id,
        fromPortRange: 8080,
        toPortRange: 8080,
        ipProtocol: "tcp",
        ipRange: "0.0.0.0/0",
    },
);

const resourceConf = new cloudinit.Config("hello", {
    gzip: false,
    base64Encode: true,
    parts: [
        {
            contentType: "text/x-shellscript",
            content: script,
        },
    ],
});

const vm = new outscale.Vm("hello", {
    imageId: imageId,
    vmType: "tinav7.c1r1p2",
    keypairName: keypairName,
    securityGroupIds: [security_group.id],
    placementSubregionName: subregionName,
    placementTenancy: "default",
    userData: resourceConf.rendered,
});

const volume = new outscale.Volume("hello", {
    subregionName: subregionName,
    volumeType: "gp2",
    size: 80,
});

const volumeLink = new outscale.VolumeLink("hello", {
    deviceName: "/dev/sdb",
    volumeId: volume.id,
    vmId: vm.id,
});

const publicIpLink = new outscale.PublicIpLink("hello", {
    vmId: vm.id,
    publicIpId: public_ip.id,
});
