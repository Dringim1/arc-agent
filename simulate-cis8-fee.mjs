import { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";
import { credentials } from "@grpc/grpc-js";

import * as AccountAddress from "./node_modules/@concordium/web-sdk/lib/esm/types/AccountAddress.js";
import * as ContractAddress from "./node_modules/@concordium/web-sdk/lib/esm/types/ContractAddress.js";
import * as CcdAmount from "./node_modules/@concordium/web-sdk/lib/esm/types/CcdAmount.js";
import * as ReceiveName from "./node_modules/@concordium/web-sdk/lib/esm/types/ReceiveName.js";
import * as Energy from "./node_modules/@concordium/web-sdk/lib/esm/types/Energy.js";
import * as Parameter from "./node_modules/@concordium/web-sdk/lib/esm/types/Parameter.js";

const client = new ConcordiumGRPCNodeClient(
  "grpc.mainnet.concordium.software",
  20000,
  credentials.createSsl()
);

const parameterHex =
  "0b0000006569703135353a3530343216000000736563703235366b312d756e636f6d707265737365644100000004c761ddb1ec675c7b402478f822752875cb30106946feb426cd7ffaea6a6d510f4946efd4b10c6eb7093883f96389f60f9fd39f9f1156a3d67775b094f445f6a916000000657468657265756d2d706572736f6e616c2d7369676e41000000aae7ec02dbc7e0400219da0d50254d881742089361ce4a083ac68923991ac83a6c9fe97bce59e55310ca6411d23ee1bd9f0e98b3465799a0a8d1649a26a6e41b1b00000000";

const context = {
  invoker: AccountAddress.fromBase58(
    "4ZwbQ8PnSus6RrovtbKZ6aEuih3HKanS25mkCrmu5asHiFDcee"
  ),
  contract: ContractAddress.create(10081, 0),
  amount: CcdAmount.fromMicroCcd(0n),
  method: ReceiveName.fromString("CIS-8.registerExternalKey"),
  parameter: Parameter.fromHexString(parameterHex),
  energy: Energy.create(30000n),
};

try {
  console.log("Simulating CIS-8 registration on Concordium Mainnet...");

  const result = await client.invokeContract(context);

  if (!result) {
    console.log("Simulation returned no result.");
  } else {
    console.log("SIMULATION RESULT:");
    console.dir(result, { depth: 8 });

    if (result.usedEnergy !== undefined) {
      console.log(
        "ACTUAL EXECUTION ENERGY:",
        result.usedEnergy.toString(),
        "NRG"
      );
    }
  }
} catch (error) {
  console.error("SIMULATION ERROR:", error);
}