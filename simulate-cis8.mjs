import * as sdk from "@concordium/web-sdk";
import * as node from "@concordium/web-sdk/nodejs";

const account =
  "4ZwbQ8PnSus6RrovtbKZ6aEuih3HKanS25mkCrmu5asHiFDcee";

const parameterHex =
  "0b0000006569703135353a3530343216000000736563703235366b312d756e636f6d707265737365644100000004c761ddb1ec675c7b402478f822752875cb30106946feb426cd7ffaea6a6d510f4946efd4b10c6eb7093883f96389f60f9fd39f9f1156a3d67775b094f445f6a916000000657468657265756d2d706572736f6e616c2d7369676e41000000aae7ec02dbc7e0400219da0d50254d881742089361ce4a083ac68923991ac83a6c9fe97bce59e55310ca6411d23ee1bd9f0e98b3465799a0a8d1649a26a6e41b1b00000000";

const client = new node.ConcordiumGRPCNodeClient(
  "grpc.mainnet.concordium.software",
  20000,
  node.credentials.createSsl(),
  { timeout: 20000 }
);

const context = {
  invoker: sdk.AccountAddress.fromBase58(account),
  contract: sdk.ContractAddress.create(10081, 0),
  amount: sdk.CcdAmount.fromMicroCcd(0n),
  method: sdk.ReceiveName.fromString(
    "CIS-8.registerExternalKey"
  ),
  parameter: sdk.Parameter.fromHexString(parameterHex),
  energy: sdk.Energy.create(3000n),
};

try {
  console.log("Network: Concordium Mainnet");
  console.log("Contract: <10081,0>");
  console.log("Parameter length:", parameterHex.length / 2);
  console.log("Starting read-only simulation...");

  const result = await client.invokeContract(context);

  console.log("\nSimulation result:");
  console.dir(result, { depth: 10 });

  console.log("\nExecution tag:", result.tag);
  console.log("Energy used:", result.usedEnergy);
} catch (error) {
  console.error("Simulation error:");
  console.error(error);
}
