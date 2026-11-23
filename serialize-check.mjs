import * as sdk from "@concordium/web-sdk";

const schemaBase64 =
  "FAADAAAADAAAAGV4dGVybmFsX2tleRQAAwAAAAkAAABuYW1lc3BhY2UWAggAAABrZXlfdHlwZRYCCgAAAHB1YmxpY19rZXkQAgIFAAAAcHJvb2YUAAIAAAAGAAAAc2NoZW1lFgIJAAAAc2lnbmF0dXJlEAICCAAAAG1ldGFkYXRhEAIUAAIAAAADAAAAa2V5FgIFAAAAdmFsdWUWAg==";

const schema = Buffer.from(schemaBase64, "base64");
const rawSchema = schema.buffer.slice(
  schema.byteOffset,
  schema.byteOffset + schema.byteLength
);

const parameters = {
  external_key: {
    key_type: "secp256k1-uncompressed",
    namespace: "eip155:5042",
    public_key: [
      4, 199, 97, 221, 177, 236, 103, 92, 123, 64, 36, 120,
      248, 34, 117, 40, 117, 203, 48, 16, 105, 70, 254, 180,
      38, 205, 127, 250, 234, 106, 109, 81, 15, 73, 70, 239,
      212, 177, 12, 110, 183, 9, 56, 131, 249, 99, 137, 246,
      15, 159, 211, 159, 159, 17, 86, 163, 214, 119, 117, 176,
      148, 244, 69, 246, 169
    ]
  },
  metadata: [],
  proof: {
    scheme: "ethereum-personal-sign",
    signature: [
      170, 231, 236, 2, 219, 199, 224, 64,
      2, 25, 218, 13, 80, 37, 77, 136,
      23, 66, 8, 147, 97, 206, 74, 8,
      58, 198, 137, 35, 153, 26, 200, 58,
      108, 159, 233, 123, 206, 89, 229, 83,
      16, 202, 100, 17, 210, 62, 225, 189,
      159, 14, 152, 179, 70, 87, 153, 160,
      168, 209, 100, 154, 38, 166, 228, 27,
      27
    ],
  },
};
console.log("Signature array length:", parameters.proof.signature.length);
console.log("Signature hex:", Buffer.from(parameters.proof.signature).toString("hex"));
console.log("Public key length:", parameters.external_key.public_key.length);
const result = sdk.serializeTypeValue(parameters, rawSchema, true);

console.log("SDK hex:", Buffer.from(result.buffer).toString("hex"));
console.log("SDK length:", result.buffer.length);