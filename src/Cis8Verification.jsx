import { useEffect, useRef, useState } from "react";
import { ethers } from "ethers";

const MAINNET_GENESIS_HASH =
  "9dd9ca4d19e9393877d2c44b70f89acbfc0883c2243e5eeaecc0d1cd0503f478";

const EXPECTED_NAMESPACE = "eip155:5042";
const EXPECTED_KEY_TYPE = "secp256k1-compressed";

const PUBLIC_KEY =
  "03c761ddb1ec675c7b402478f822752875cb30106946feb426cd7ffaea6a6d510f";

const REGISTRY_URL =
  "https://agent-registry-mcp.concordium.com/mcp";

export default function Cis8Verification({ metaMaskAddress }) {
  const [status, setStatus] = useState("Not verified");
  const [busy, setBusy] = useState(false);
  const [details, setDetails] = useState(null);
const verificationRun = useRef(0);

useEffect(() => {
  verificationRun.current += 1;

  function handleWalletChange() {
    verificationRun.current += 1;
    setStatus("Wallet changed. Verify again.");
    setDetails(null);
    setBusy(false);
  }

  if (window.ethereum) {
    window.ethereum.on("accountsChanged", handleWalletChange);
    window.ethereum.on("chainChanged", handleWalletChange);
  }

  return () => {
    if (window.ethereum) {
      window.ethereum.removeListener(
        "accountsChanged",
        handleWalletChange
      );
      window.ethereum.removeListener(
        "chainChanged",
        handleWalletChange
      );
    }
  };
}, [metaMaskAddress]);

 async function verifyIdentity() {
    const runId = ++verificationRun.current;

    setBusy(true);
    setStatus("Checking connected wallets...");
    setDetails(null);

    try {
      if (!metaMaskAddress) {
        throw new Error("Connect MetaMask first.");
      }

      const concordium = window.concordium;

      if (!concordium) {
        throw new Error("Concordium Wallet was not detected.");
      }

      const account = await concordium.connect();
      if (runId !== verificationRun.current) return;

      if (!account) {
        throw new Error("No Concordium account was returned.");
      }

      const chain = await concordium.getSelectedChain();
      if (runId !== verificationRun.current) return;

      const genesisHash =
        typeof chain === "string"
          ? chain
          : chain?.genesisHash;

      if (genesisHash !== MAINNET_GENESIS_HASH) {
        throw new Error("Concordium Mainnet is required.");
      }

      setStatus("Checking registered external key...");

      const response = await fetch(REGISTRY_URL, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: {
            name: "owner_of_key",
            arguments: {
              network: "mainnet",
              external_key: {
                namespace: EXPECTED_NAMESPACE,
                key_type: EXPECTED_KEY_TYPE,
                public_key_hex: PUBLIC_KEY,
              },
            },
          },
        }),
      });
      if (runId !== verificationRun.current) return;
      if (!response.ok) {
        throw new Error(`Registry HTTP error: ${response.status}`);
      }

      const data = await response.json();

      if (runId !== verificationRun.current) return;

      if (data.error || data.result?.isError) {
        throw new Error("Registry lookup failed.");
      }

      const text = data.result?.content?.find(
        (item) => item.type === "text"
      )?.text;

      if (!text) {
        throw new Error("Registry returned no registration data.");
      }

      const registration = JSON.parse(text);

      if (
        registration.status !== "Active" ||
        registration.network !== "mainnet"
      ) {
        throw new Error("Registration is not active on Mainnet.");
      }

      if (registration.owner !== account) {
        throw new Error("Concordium account does not own this key.");
      }

      const registeredKey = registration.external_key;

      if (
        registeredKey.namespace !== EXPECTED_NAMESPACE ||
        registeredKey.key_type !== EXPECTED_KEY_TYPE ||
        registeredKey.public_key_hex.toLowerCase() !== PUBLIC_KEY.toLowerCase()
      ) {
        throw new Error("Registered public key does not match.");
      }

      setStatus("Checking MetaMask address...");

      const uncompressedPublicKey = ethers.SigningKey.computePublicKey(`0x${PUBLIC_KEY}`, false);
      const derivedAddress = ethers.computeAddress(uncompressedPublicKey);

      if (
        ethers.getAddress(derivedAddress) !==
        ethers.getAddress(metaMaskAddress)
      ) {
        throw new Error("MetaMask address does not match registered key.");
      }

      setDetails({
        concordiumAccount: account,
        metaMaskAddress: ethers.getAddress(metaMaskAddress),
        namespace: registeredKey.namespace,
        keyType: registeredKey.key_type,
        proofScheme: registration.proof_scheme,
        lastUpdated: registration.last_updated,
      });

      setStatus("Verified");
   } catch (error) {
  if (runId === verificationRun.current) {
    console.error("CIS-8 verification:", error);
    setStatus(`Verification failed: ${error.message || String(error)}`);
  }
 }
 finally {
  if (runId === verificationRun.current) {
    setBusy(false);
   }
  }
}
  
 return (
    <section className="card">
      <h3>Concordium Identity Verification</h3>

      <p>
        Verify your Concordium account's active CIS-8
        registration against your connected Arc wallet.
      </p>

      <button
        type="button"
        className="approve-button"
        onClick={verifyIdentity}
        disabled={busy || !metaMaskAddress}
      >
        {busy ? "Verifying..." : "Verify Concordium Identity"}
      </button>

      <p aria-live="polite">
        <strong>Status:</strong> {status}
      </p>

      {details && (
        <div className="verification-details">
          <p><strong>Concordium account:</strong> {details.concordiumAccount}</p>
          <p><strong>MetaMask:</strong> {details.metaMaskAddress}</p>
          <p><strong>Namespace:</strong> {details.namespace}</p>
          <p><strong>Key type:</strong> {details.keyType}</p>
          <p><strong>Proof scheme:</strong> {details.proofScheme}</p>
          <p><strong>Last updated:</strong> {details.lastUpdated}</p>
        </div>
      )}
    </section>
  );
}