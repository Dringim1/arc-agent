import { useState } from "react";
import {
  CcdAmount,
  ContractAddress,
  ReceiveName,
  Energy,
  AccountTransactionType,
  Parameter,
} from "@concordium/web-sdk";

const EXPECTED_ACCOUNT =
  "4ZwbQ8PnSus6RrovtbKZ6aEuih3HKanS25mkCrmu5asHiFDcee";

const MAINNET_GENESIS_HASH =
  "9dd9ca4d19e9393877d2c44b70f89acbfc0883c2243e5eeaecc0d1cd0503f478";

const PARAMETER_SCHEMA =
  "FAADAAAADAAAAGV4dGVybmFsX2tleRQAAwAAAAkAAABuYW1lc3BhY2UWAggAAABrZXlfdHlwZRYCCgAAAHB1YmxpY19rZXkQAgIFAAAAcHJvb2YUAAIAAAAGAAAAc2NoZW1lFgIJAAAAc2lnbmF0dXJlEAICCAAAAG1ldGFkYXRhEAIUAAIAAAADAAAAa2V5FgIFAAAAdmFsdWUWAg==";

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
    ],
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
export default function Cis8Registration() {
  const [status, setStatus] = useState("Not submitted");
  const [busy, setBusy] = useState(false);

  async function registerKey() {
    setBusy(true);
    setStatus("Connecting to Concordium Wallet...");

    try {
      const wallet = window.concordium;

      if (!wallet) {
        throw new Error("Concordium Wallet was not detected.");
      }

      const account = await wallet.connect();

      if (account !== EXPECTED_ACCOUNT) {
        throw new Error("Connected account does not match the expected account.");
      }

      const chain = await wallet.getSelectedChain();
      const genesisHash =
        typeof chain === "string" ? chain : chain?.genesisHash;

      if (genesisHash !== MAINNET_GENESIS_HASH) {
        throw new Error("Wrong Concordium network. Mainnet is required.");
      }

      setStatus("Preparing transaction for wallet review...");

      const payload = {
        amount: CcdAmount.fromMicroCcd(0n),
        address: ContractAddress.create(10081, 0),
        receiveName: ReceiveName.fromString("CIS-8.registerExternalKey"),
        maxContractExecutionEnergy: Energy.create(3000n),
      };

      const schema = {
        type: "parameter",
        value: PARAMETER_SCHEMA,
      };
      const serializedParameter = Parameter.fromHexString(
        "0b0000006569703135353a3530343216000000736563703235366b312d756e636f6d707265737365644100000004c761ddb1ec675c7b402478f822752875cb30106946feb426cd7ffaea6a6d510f4946efd4b10c6eb7093883f96389f60f9fd39f9f1156a3d67775b094f445f6a916000000657468657265756d2d706572736f6e616c2d7369676e41000000aae7ec02dbc7e0400219da0d50254d881742089361ce4a083ac68923991ac83a6c9fe97bce59e55310ca6411d23ee1bd9f0e98b3465799a0a8d1649a26a6e41b1b00000000"
      );

      console.log(
        "Verified registration parameter length:",
        serializedParameter.buffer.length
      );
      const transactionHash = await wallet.sendTransaction(
        account,
        AccountTransactionType.Update,
        payload,
        parameters,
        schema
      );

      setStatus(
        `Wallet returned: ${transactionHash}. Verify transaction success before confirming registration.`
      );
    } catch (error) {
      console.error("CIS-8 registration:", error);
      setStatus(`Error: ${error.message || String(error)}`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card">
      <h3>Concordium CIS-8 Key Registration</h3>

      <p>
        Register your Arc Mainnet public key with your Concordium
        Mainnet account. This is independent of Arc USDC payments.
      </p>

      <button type="button" onClick={registerKey} disabled={busy}>
        {busy ? "Waiting..." : "Register Arc key on Concordium"}
      </button>

      <p aria-live="polite">{status}</p>
    </section>
  );
}