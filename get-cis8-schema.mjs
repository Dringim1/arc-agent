import { ConcordiumGRPCNodeClient } from "@concordium/web-sdk/nodejs";
import { credentials } from "@grpc/grpc-js";
import * as ModuleReference from "./node_modules/@concordium/web-sdk/lib/esm/types/ModuleReference.js";
import * as ContractName from "./node_modules/@concordium/web-sdk/lib/esm/types/ContractName.js";
import * as EntrypointName from "./node_modules/@concordium/web-sdk/lib/esm/types/EntrypointName.js";
import {
    getUpdateContractParameterSchema,
  displayTypeSchemaTemplate,
  serializeUpdateContractParameters,
  deserializeTypeValue,
} from "@concordium/web-sdk/schema";
const client = new ConcordiumGRPCNodeClient(
  "grpc.mainnet.concordium.software",
  20000,
  credentials.createSsl()
);

const moduleRef = ModuleReference.fromHexString(
  "08f71acbd16cdaca1e4184dbbc59b773ffc8f93c76fe2e56bfbd50bfcbee9d1d"
);

try {
  const schema = await client.getEmbeddedSchema(moduleRef);

  console.log("MODULE SCHEMA RETRIEVED");

  const parameterSchema = getUpdateContractParameterSchema(
  schema.buffer,
  ContractName.fromString("CIS-8"),
  EntrypointName.fromString("registerExternalKey"),
  3
);
  console.log("REGISTRATION PARAMETER SCHEMA:");
  console.log(Buffer.from(parameterSchema).toString("hex"));

  console.log("EXPECTED PARAMETER STRUCTURE:");
  console.log(displayTypeSchemaTemplate(parameterSchema));
  const publicKeyHex =
    "04c761ddb1ec675c7b402478f822752875cb30106946feb426cd7ffaea6a6d510f4946efd4b10c6eb7093883f96389f60f9fd39f9f1156a3d67775b094f445f6a9";

  const signatureHex =
    "aae7ec02dbc7e0400219da0d50254d881742089361ce4a083ac68923991ac83a6c9fe97bce59e55310ca6411d23ee1bd9f0e98b3465799a0a8d1649a26a6e41b1b";

  const parameters = {
    external_key: {
      key_type: "secp256k1-uncompressed",
      namespace: "eip155:5042",
      public_key: Array.from(Buffer.from(publicKeyHex, "hex"))
    },
    metadata: [],
    proof: {
      scheme: "ethereum-personal-sign",
      signature: Array.from(Buffer.from(signatureHex, "hex"))
    }
  };

  const serialized = serializeUpdateContractParameters(
    ContractName.fromString("CIS-8"),
    EntrypointName.fromString("registerExternalKey"),
    parameters,
    schema.buffer,
    3
  );

  console.log("SERIALIZATION SUCCESSFUL");
  console.log("Serialized length:", serialized.buffer.length);
  console.log("Serialized parameter hex:", Buffer.from(serialized.buffer).toString("hex"));

  const decoded = deserializeTypeValue(
    serialized.buffer,
    parameterSchema
  );

  console.log("DECODED PARAMETERS:");
  console.log(JSON.stringify(decoded, (_, value) =>
    typeof value === "bigint" ? value.toString() : value, 2
  ));
} catch (error) {
  console.error("SCHEMA RETRIEVAL FAILED:");
  console.error(error);
}
