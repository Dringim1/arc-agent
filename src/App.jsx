import { useEffect, useRef, useState } from "react";
import { ethers } from "ethers";
import { evaluatePaymentPolicy } from "./lib/paymentPolicy.js";
import "./App.css";
import Cis8Registration from "./Cis8Registration.jsx";
import Cis8Verification from "./Cis8Verification.jsx";
const ARC_CHAIN_ID = 5042;

const USDC_ADDRESS =
  "0x3600000000000000000000000000000000000000";

const USDC_ABI = [
  "function balanceOf(address account) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function transfer(address to, uint256 amount) returns (bool)",
];
async function checkArcTransferFunds(
  provider,
  signer,
  sender,
  recipient,
  amountInUnits
) {
  const usdcContract = new ethers.Contract(
    USDC_ADDRESS,
    USDC_ABI,
    signer
  );

  const [nativeBalance, estimatedGas, feeData] =
    await Promise.all([
      provider.getBalance(sender),
      usdcContract.transfer.estimateGas(
        recipient,
        amountInUnits
      ),
      provider.getFeeData(),
    ]);

  const maxFeePerGas =
    feeData.maxFeePerGas ?? feeData.gasPrice;

  if (!maxFeePerGas) {
    throw new Error(
      "Unable to retrieve Arc gas fee information."
    );
  }

  // Add a 20% gas-limit safety margin.
  const gasLimit = (estimatedGas * 120n + 99n) / 100n;

  const estimatedFee = gasLimit * maxFeePerGas;

  // Convert the ERC-20 amount from 6 to 18 decimals.
  const paymentInNativeUnits =
    amountInUnits * 10n ** 12n;

  const requiredBalance =
    paymentInNativeUnits + estimatedFee;

  if (nativeBalance < requiredBalance) {
    return {
      sufficient: false,
      balance: ethers.formatEther(nativeBalance),
      payment: ethers.formatEther(paymentInNativeUnits),
      estimatedFee: ethers.formatEther(estimatedFee),
    };
  }

  return {
    sufficient: true,
    balance: ethers.formatEther(nativeBalance),
    payment: ethers.formatEther(paymentInNativeUnits),
    estimatedFee: ethers.formatEther(estimatedFee),
  };
}

const TEST_RECIPIENT =
  "0x4B3c34eE59bC67843b2A22e62F75C60CdAC56e9b";

const VERIFIED_TX_HASH =
  "0x990040e12831332ea78cde18e5638ae495ac7e40c085850c11bb73e8c06b4b49";

const ARCSCAN_TX_URL =
  `https://arc-scan.org/tx/${VERIFIED_TX_HASH}`;

function App() {
  const [request, setRequest] = useState("");
  const [recipient, setRecipient] = useState("");
  const [wallet, setWallet] = useState(null);
  const [network, setNetwork] = useState("");
  const [usdcBalance, setUsdcBalance] = useState(null);
  const [result, setResult] = useState(null);
  const [approvalRequested, setApprovalRequested] = useState(false);
  const [approved, setApproved] = useState(false);
  const [transactionReady, setTransactionReady] = useState(false);
  const [transactionHash, setTransactionHash] = useState("");
  const [transactionConfirmed, setTransactionConfirmed] = useState(false);
  const [transactionStatus, setTransactionStatus] = useState("");
  const [walletError, setWalletError] = useState("");
  const [recipientError, setRecipientError] = useState("");
  const [approvalSnapshot, setApprovalSnapshot] = useState(null);
  const [transactionSnapshot, setTransactionSnapshot] = useState(null);
  const transactionInFlight = useRef(false);
  const examples = [
    "Send 0.01 USDC to the test recipient",
    "Send 0.005 USDC to the test recipient",
    "Send 0.01 USDC to my recipient",
  ];
  useEffect(() => {
    if (!window.ethereum) {
      return;
    }

    function invalidateApproval() {
      setApprovalRequested(false);
      setApproved(false);
      setApprovalSnapshot(null);
      setTransactionReady(false);setTransactionHash("");
      setTransactionSnapshot(null);
      setTransactionConfirmed(false);
    }

    function handleAccountsChanged(accounts) {
      invalidateApproval();
      setUsdcBalance(null);

      if (!accounts || accounts.length === 0) {
        setWallet(null);
        setNetwork("");
        setWalletError("MetaMask wallet disconnected.");
        return;
      }

      setWallet(accounts[0]);
      setNetwork("");
      setWalletError(
        "Wallet account changed. Reconnect to refresh wallet details."
      );
    }

    function handleChainChanged(chainId) {
      invalidateApproval();
      setUsdcBalance(null);

      const newChainId = Number(chainId);

      if (newChainId === ARC_CHAIN_ID) {
        setNetwork("Arc Mainnet");
        setWalletError(
          "Network changed. Reconnect your wallet to refresh its balance."
        );
      } else {
        setNetwork(`Wrong network - Chain ID ${newChainId}`);
        setWalletError(
          "Wrong network. Switch MetaMask to Arc Mainnet."
        );
      }
    }

    window.ethereum.on("accountsChanged", handleAccountsChanged);
    window.ethereum.on("chainChanged", handleChainChanged);

    return () => {
      window.ethereum.removeListener(
        "accountsChanged",
        handleAccountsChanged
      );
      window.ethereum.removeListener(
        "chainChanged",
        handleChainChanged
      );
    };
  }, []);
  async function readWalletBalance(provider, address) {
    const usdcContract = new ethers.Contract(
      USDC_ADDRESS,
      USDC_ABI,
      provider
    );

    const [rawBalance, decimals] = await Promise.all([
      usdcContract.balanceOf(address),
      usdcContract.decimals(),
    ]);

    return ethers.formatUnits(rawBalance, decimals);
  }

  async function connectWallet() {
    if (!window.ethereum) {
      alert("Please install MetaMask first.");
      return;
    }

    try {
      setWalletError("");
      setApprovalRequested(false);
      setApproved(false);
      setApprovalSnapshot(null);
      setTransactionReady(false);
      setTransactionHash("");
      setTransactionSnapshot(null);
      setTransactionConfirmed(false);
      setTransactionStatus("");

      const provider = new ethers.BrowserProvider(
        window.ethereum
      );

      const accounts = await provider.send(
        "eth_requestAccounts",
        []
      );

      if (!accounts || accounts.length === 0) {
        alert("No wallet account was found.");
        return;
      }

      const address = accounts[0];
      const networkInfo = await provider.getNetwork();
      const chainId = Number(networkInfo.chainId);

      setWallet(address);

      if (chainId !== ARC_CHAIN_ID) {
        setNetwork(`Wrong network - Chain ID ${chainId}`);
        setUsdcBalance(null);

        setWalletError(
          "Please switch MetaMask to Arc Mainnet (Chain ID 5042)."
        );

        return;
      }

      const balance = await readWalletBalance(
        provider,
        address
      );

      setNetwork("Arc Mainnet");
      setUsdcBalance(balance);
    } catch (error) {
      console.error("Wallet connection error:", error);

      setWalletError(
        "Wallet connection or balance check failed."
      );
    }
  }

 function checkRequest() {
  const text = request.trim();

  if (!text) {
    return;
  }

  const policy = evaluatePaymentPolicy(text);

  // Extract wallet-address-like strings from the request.
  const addresses = text.match(/0x[a-zA-Z0-9]{1,}/g) || [];

  let finalPolicy = policy;


  if (addresses.length > 1) {
    finalPolicy = {
      ...policy,
      status: "INVALID REQUEST",
      message: "Multiple recipient addresses detected. Use only one recipient address.",
    };
  } else if (
    addresses.length === 1 &&
    !ethers.isAddress(addresses[0])
  ) {
    finalPolicy = {
      ...policy,
      status: "INVALID REQUEST",
      message: "The wallet address in your request is invalid.",
    };
  } else if (
    addresses.length === 1 &&
    addresses[0].toLowerCase() !== recipient.trim().toLowerCase()
  ) {
    finalPolicy = {
      ...policy,
      status: "INVALID REQUEST",
      message: "Recipient mismatch. The confirmed wallet address does not match the address in your payment request.",
    };
  }



  setResult({
    request: text,
    ...finalPolicy,
  });

  setApprovalRequested(false);
  setApproved(false);
  setApprovalSnapshot(null);
  setTransactionReady(false);
  setTransactionHash("");
  setTransactionSnapshot(null);
  setTransactionConfirmed(false);
  setTransactionStatus("");
  setRecipientError("");
 }

 function createApprovalSnapshot() {
  if (!result || !result.request) {
    return {
      snapshot: null,
      error: "Check a payment request before requesting approval.",
    };
  }

  if (result.request !== request.trim()) {
    return {
      snapshot: null,
      error: "The payment request has changed. Check it again.",
    };
  }

  const policy = evaluatePaymentPolicy(result.request);

  if (
    !["WITHIN POLICY", "REVIEW REQUIRED"].includes(result.status) ||
    policy.status !== result.status ||
    policy.amount !== result.amount ||
    !Number.isFinite(policy.amount) ||
    policy.amount <= 0
  ) {
    return {
      snapshot: null,
      error: "This payment request does not qualify for approval.",
    };
  }

  const addresses =
    result.request.match(/0x[a-zA-Z0-9]{1,}/g) || [];

  if (addresses.length > 1) {
    return {
      snapshot: null,
      error: "Multiple recipient addresses detected.",
    };
  }

  if (
    addresses.length === 1 &&
    (
      !ethers.isAddress(addresses[0]) ||
      addresses[0].toLowerCase() !== recipient.trim().toLowerCase()
    )
  ) {
    return {
      snapshot: null,
      error: "The confirmed recipient does not match the payment request.",
    };
  }

  if (!ethers.isAddress(recipient.trim())) {
    return {
      snapshot: null,
      error: "Invalid recipient wallet address.",
    };
  }
  if (
    recipient.trim().toLowerCase() ===
    ethers.ZeroAddress.toLowerCase()
  ) {
    return {
      snapshot: null,
      error: "The zero address cannot be used as a payment recipient.",
    };
  }
  if (!wallet) {
    return {
      snapshot: null,
      error: "Connect your wallet before approving a payment.",
    };
  }

  if (network !== "Arc Mainnet") {
    return {
      snapshot: null,
      error: "Connect to Arc Mainnet before approving a payment.",
    };
  }

  return {
    snapshot: {
      request: result.request,
      amount: policy.amount,
      recipient: recipient.trim(),
      wallet: wallet.toLowerCase(),
      chainId: ARC_CHAIN_ID,
    },
    error: "",
  };
}
  function requestApproval() {
  const validation = createApprovalSnapshot();

  if (!validation.snapshot) {
    setRecipientError(validation.error);
    return;
  }

  setRecipientError("");
  setApprovalSnapshot(validation.snapshot);
  setApproved(false);
  setTransactionReady(false);
  setApprovalRequested(true);
}
  function approveRequest() {
  const validation = createApprovalSnapshot();

  if (!validation.snapshot) {
    setRecipientError(validation.error);
    setApprovalRequested(false);
    setApproved(false);
    setApprovalSnapshot(null);
    return;
  }

  setRecipientError("");
  setApprovalSnapshot(validation.snapshot);
  setApproved(true);
  setApprovalRequested(false);
}

async function prepareTransaction() {
  setRecipientError("");
  setTransactionStatus("");
  setTransactionReady(false);

  if (!approved || !approvalSnapshot) {
    setRecipientError(
      "Human approval is required before preparing a transaction."
    );
    return;
  }

  const snapshot = approvalSnapshot;

  const policy = result?.request
    ? evaluatePaymentPolicy(result.request)
    : null;

  if (
    !policy ||
    !["WITHIN POLICY", "REVIEW REQUIRED"].includes(policy.status) ||
    policy.amount !== snapshot.amount ||
    result.amount !== snapshot.amount ||
    result.request !== request.trim() ||
    snapshot.request !== result.request
  ) {
    setRecipientError(
      "The approved payment request has changed or is no longer valid. Request approval again."
    );
    return;
  }

  if (
    !ethers.isAddress(recipient.trim()) ||
    recipient.trim().toLowerCase() !==
      snapshot.recipient.toLowerCase()
  ) {
    setRecipientError(
      "The recipient does not match the approved recipient."
    );
    return;
  }

  if (
    !wallet ||
    wallet.toLowerCase() !== snapshot.wallet
  ) {
    setRecipientError(
      "The connected wallet does not match the approved wallet."
    );
    return;
  }

  if (
    network !== "Arc Mainnet" ||
    snapshot.chainId !== ARC_CHAIN_ID
  ) {
    setRecipientError(
      "The approved transaction must use Arc Mainnet."
    );
    return;
  }

  try {
    setTransactionStatus("Checking payment and estimated gas...");

    const provider = new ethers.BrowserProvider(window.ethereum);
    const networkInfo = await provider.getNetwork();

    if (Number(networkInfo.chainId) !== snapshot.chainId) {
      throw new Error("MetaMask is not connected to Arc Mainnet.");
    }

    const signer = await provider.getSigner();
    const sender = await signer.getAddress();

    if (sender.toLowerCase() !== snapshot.wallet) {
      throw new Error(
        "The connected wallet does not match the approved wallet."
      );
    }

    const amountInUnits = ethers.parseUnits(
      snapshot.amount.toString(),
      6
    );

    const funds = await checkArcTransferFunds(
      provider,
      signer,
      sender,
      snapshot.recipient,
      amountInUnits
    );

        if (!funds.sufficient) {
      setRecipientError(
        `Insufficient USDC for payment and estimated gas. Balance: ${funds.balance} USDC. Payment: ${funds.payment} USDC. Estimated gas: ${funds.estimatedFee} USDC.`
      );
      setTransactionStatus("");
      return;
    }

    setTransactionStatus(
      `Balance and estimated gas checked. Estimated fee: ${funds.estimatedFee} USDC.`
    );

    setTransactionReady(true);
  } catch (error) {
    console.error("Transaction preparation error:", error);

    setTransactionReady(false);
    setTransactionStatus(
      "Transaction preparation failed: " +
      (error.shortMessage || error.message || "Unable to verify balance and gas.")
    );
  }
} 
async function sendUSDC() {
  if (transactionInFlight.current) {
    return;
  }
  const snapshot = approvalSnapshot;

  if (!approved || !transactionReady || !snapshot) {
    setTransactionStatus(
      "Transaction stopped: valid human approval is required."
    );
    return;
  }

   // Clear previous transaction results.
  setTransactionHash("");
  setTransactionConfirmed(false);
  setTransactionSnapshot({ ...snapshot });
  setTransactionStatus("Verifying wallet and approval...");

  // Consume approval before attempting the transaction.
 transactionInFlight.current = true;

try {
  setApproved(false);
  setApprovalSnapshot(null);
  setTransactionReady(false);

  if (!window.ethereum) {
    setTransactionStatus(
      "MetaMask was not found. Request approval again."
    );
    return;
  }
  const policy = evaluatePaymentPolicy(snapshot.request);

  if (
    snapshot.request !== request.trim() ||
    snapshot.request !== result?.request ||
    snapshot.amount !== result?.amount ||
    snapshot.amount !== policy.amount ||
    !["WITHIN POLICY", "REVIEW REQUIRED"].includes(policy.status) ||
    !ethers.isAddress(snapshot.recipient) ||
snapshot.recipient.toLowerCase() ===
  ethers.ZeroAddress.toLowerCase() ||
snapshot.recipient.toLowerCase() !== recipient.trim().toLowerCase() ||
    !wallet ||
    snapshot.wallet !== wallet.toLowerCase() ||
    snapshot.chainId !== ARC_CHAIN_ID ||
    network !== "Arc Mainnet"
  ) {
    setTransactionReady(false);
    setTransactionStatus(
      "Transaction stopped: approved payment details have changed. Request approval again."
    );
    return;
  }

    setTransactionReady(false);
    setTransactionStatus("Verifying wallet and approval...");

    const provider = new ethers.BrowserProvider(window.ethereum);

    const networkInfo = await provider.getNetwork();

    if (Number(networkInfo.chainId) !== snapshot.chainId) {
      setTransactionStatus(
        "Transaction stopped: switch MetaMask to Arc Mainnet."
      );
      return;
    }

    const signer = await provider.getSigner();
    const sender = await signer.getAddress();

    if (sender.toLowerCase() !== snapshot.wallet) {
      setTransactionStatus(
        "Transaction stopped: MetaMask account does not match the approved wallet."
      );
      return;
    }

    const usdcContract = new ethers.Contract(
      USDC_ADDRESS,
      USDC_ABI,
      signer
    );
const decimals = await usdcContract.decimals();

if (Number(decimals) !== 6) {
  throw new Error(
    "Unexpected USDC decimals. Transaction stopped."
  );
}

const amountInUnits = ethers.parseUnits(
  snapshot.amount.toString(),
  6
);
    const balanceInUnits =
      await usdcContract.balanceOf(sender);

    if (amountInUnits > balanceInUnits) {
      setTransactionStatus(
        "Transaction stopped: insufficient USDC balance."
      );
      return;
    }
    
    const finalFunds = await checkArcTransferFunds(
  provider,
  signer,
  sender,
  snapshot.recipient,
  amountInUnits
);

if (!finalFunds.sufficient) {
  setTransactionStatus(
    `Transaction stopped: insufficient USDC for payment and estimated gas. Balance: ${finalFunds.balance} USDC. Payment: ${finalFunds.payment} USDC. Estimated gas: ${finalFunds.estimatedFee} USDC.`
  );
  return;
}
    const finalNetwork = await provider.getNetwork();
    const finalSender = await signer.getAddress();

    if (
      Number(finalNetwork.chainId) !== snapshot.chainId ||
      finalSender.toLowerCase() !== snapshot.wallet
    ) {
      setTransactionStatus(
        "Transaction stopped: wallet account or network changed."
      );
      return;
    }

    setTransactionStatus(
      "Waiting for MetaMask confirmation..."
    );

    const transaction = await usdcContract.transfer(
      snapshot.recipient,
      amountInUnits
    );

    setTransactionHash(transaction.hash);

    setTransactionStatus(
      "Transaction submitted. Waiting for confirmation..."
    );

    const receipt = await transaction.wait();

if (!receipt || Number(receipt.status) !== 1) {
  throw new Error(
    "Transaction was not successfully confirmed."
  );
}

setTransactionConfirmed(true);

setTransactionStatus(
  "Transaction successfully confirmed on Arc."
);

try {
  const updatedBalance = await readWalletBalance(
    provider,
    sender
  );

  setUsdcBalance(updatedBalance);
} catch (balanceError) {
  console.error("Balance refresh error:", balanceError);

  setTransactionStatus(
    "Payment confirmed on Arc, but balance refresh failed. Reconnect your wallet to refresh the balance."
  );
}
     setApproved(false);
     setApprovalSnapshot(null);
     setTransactionReady(false);
  } catch (error) {
    console.error("USDC transaction error:", error);

    if (
  error?.code === "ACTION_REJECTED" ||
  error?.code === 4001
) {
  setTransactionStatus(
    "Transaction cancelled in MetaMask. No payment was authorized."
  );
} else if (
  error?.receipt &&
  Number(error.receipt.status) === 0
) {
  setTransactionStatus(
    "Transaction reverted on Arc. Payment was not successfully finalized."
  );
} else {
  setTransactionStatus(
    "Transaction failed or confirmation is uncertain. Check ArcScan before attempting another payment."
  );
}
  } finally {
    transactionInFlight.current = false;
  }
}

function selectExample(example) {
  setRequest(example);
  setResult(null);
  setApprovalRequested(false);
  setApproved(false);
  setApprovalSnapshot(null);
  setTransactionReady(false);
  setTransactionHash("");
  setTransactionSnapshot(null);
  setTransactionConfirmed(false);
  setTransactionStatus("");
  setRecipientError("");
}


  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Arc Agent</h1>

          <p>
            Natural language payments with policy control
          </p>
        </div>

        <div className="status">
          <span className="status-dot"></span>

          {wallet ? "Wallet Connected" : "Agent Ready"}
        </div>
      </header>

      <div className="wallet-section">
        {!wallet ? (
          <button
            className="approve-button"
            onClick={connectWallet}
          >
            Connect Wallet
          </button>
        ) : (
          <div className="wallet-info">
            

            <p>
              {wallet.slice(0, 6)}...
              {wallet.slice(-4)}
            </p>

            <p>Network: {network}</p>

            {usdcBalance !== null && (
              <p>
                <strong>USDC Balance:</strong>{" "}
                {Number(usdcBalance).toFixed(6)} USDC
              </p>
            )}

            {walletError && (
              <p className="wallet-error">
                {walletError}
              </p>
            )}
          </div>
        )}
      </div>

      <main className="container">
        <section className="hero">
          <h2>What would you like to do?</h2>

          <p>
            Describe a payment or USDC action in simple language.
            Arc Agent checks the request before anything is executed.
          </p>

          <textarea
            value={request}
            onChange={(e) => {
              setRequest(e.target.value);
              setResult(null);
              setApprovalRequested(false);
              setApproved(false);
              setTransactionReady(false);
              setTransactionHash("");
              setTransactionSnapshot(null);
              setTransactionConfirmed(false);
              setTransactionStatus("");
              setRecipientError("");
            }}
            placeholder="Example: Send 0.01 USDC to the test recipient"
          />

          <button
            onClick={checkRequest}
            disabled={!request.trim()}
          >
            Check Request
          </button>

          <div className="examples">
            <span>Try an example:</span>

            {examples.map((example) => (
              <button
                key={example}
                className="example-button"
                onClick={() => selectExample(example)}
              >
                {example}
              </button>
            ))}
          </div>
        </section>

        {result && (
          <section className="result-card">
            <div className="result-header">
              <h2>Policy Check</h2>

              <span className="result-status">
                {result.status}
              </span>
            </div>

            <div className="result-details">
              <p>
                <strong>Request:</strong>{" "}
                {result.request}
              </p>

              <p>
                <strong>Amount:</strong>{" "}
                {result.amount !== null
                  ? `${result.amount} USDC`
                  : "Not detected"}
              </p>

              <p>
                <strong>Decision:</strong>{" "}
                {result.message}
              </p>
            </div>
<div className="recipient-section">
  <label htmlFor="recipient">
    Confirm Recipient Wallet Address
  </label>

  <input
    id="recipient"
    type="text"
    value={recipient}
    onChange={(e) => {
      setRecipient(e.target.value);
      setRecipientError("");
      setTransactionStatus("");
      setApprovalRequested(false);
      setApproved(false);
      setApprovalSnapshot(null);
      setTransactionReady(false);
    }}
    placeholder="Enter the full recipient wallet address"
  />

  {recipient && !ethers.isAddress(recipient.trim()) && (
    <p className="wallet-error">
      Invalid recipient wallet address.
    </p>
  )}
{recipientError && (
  <p className="wallet-error">
    {recipientError}
  </p>
)}
</div>

            {["WITHIN POLICY", "REVIEW REQUIRED"].includes(result.status) &&
  result.amount !== null &&
  result.amount > 0 &&
  ethers.isAddress(recipient.trim()) &&
  !approvalRequested &&
  !approved && (
                <button
                  className="approve-button"
                  onClick={requestApproval}
                >
                  Request Human Approval
                </button>
              )}

            {approvalRequested && !approved && (
              <div className="approval-box">
                <h3>👤 Approval Required</h3>

          <p>You are about to approve:</p>

<p>
  <strong>Original payment request:</strong>
</p>

<blockquote>
  {approvalSnapshot?.request}
</blockquote>

<strong>
  {approvalSnapshot?.amount} USDC
</strong>

<p>
  <strong>Recipient:</strong>{" "}
  {approvalSnapshot?.recipient}
</p>

<p>
  <strong>Network:</strong>{" "}
  Arc Mainnet
</p>

<p>
  <strong>Sending Wallet:</strong>{" "}
  {approvalSnapshot?.wallet}
</p>

<p>
  {result?.status === "REVIEW REQUIRED"
    ? "This amount requires additional human review. Approve only if you explicitly authorize this payment."
    : "This amount is within the demo spending threshold. Review the details and approve only if you intend to make this payment."}
</p>
                <div className="approval-actions">
                  <button
                    className="cancel-button"
                    onClick={() => {
                      setApprovalRequested(false);
                      setApproved(false);
                      setApprovalSnapshot(null);
                      setTransactionReady(false);
}}
                  >
                    Cancel
                  </button>

                  <button
                    className="approve-button"
                    onClick={approveRequest}
                  >
                    Approve Request
                  </button>
                </div>
              </div>
            )}

            {approved && !transactionReady && (
              <div className="approved-box">
                <h3>✅ Request Approved</h3>

                <p>
                  Human approval is complete.
                </p>


                <button
                  className="approve-button"
                  onClick={prepareTransaction}
                >
                  Prepare Arc Transaction
                </button>
              </div>
            )}

            {(transactionReady || transactionStatus || transactionHash) && (
              <div className="transaction-box">
                <h3>⚡ Arc Transaction</h3>

                <div className="transaction-details">
                  <p>
                    <strong>Asset:</strong> USDC
                  </p>

                  <p>
                   <strong>Amount:</strong>{" "}
{transactionSnapshot?.amount ?? approvalSnapshot?.amount ?? result?.amount} USDC
                  </p>

                  <p>
                    <strong>Recipient:</strong>{" "}
                    {transactionSnapshot?.recipient ?? approvalSnapshot?.recipient ?? recipient}
                  </p>


                  <p>
                    <strong>Network:</strong> Arc Mainnet
                  </p>
                  <p>
                  <strong>Sending Wallet:</strong>{" "}
                  {transactionSnapshot?.wallet ?? approvalSnapshot?.wallet ?? wallet}
                  </p>
                  <p>
                    <strong>Status:</strong>{" "}
                    {transactionConfirmed
                      ? "Confirmed on Arc Mainnet"
                      : transactionReady
                        ? "Ready for MetaMask confirmation"
                        : "Not completed"}
                  </p>
                </div>

                <div className="transaction-notice">
                  <strong>Real transaction</strong>

                  <p>
                    Clicking the button below will open
                    MetaMask. Nothing is sent until you
                    explicitly confirm the transaction there.
                  </p>
                </div>

                <button
                 className="approve-button"
                  onClick={sendUSDC}
                  disabled={!transactionReady}
                >
                  Send {transactionSnapshot?.amount ?? approvalSnapshot?.amount ?? result?.amount} USDC
                </button>

                {transactionStatus && (
                  <p className="transaction-status">
                    {transactionStatus}
                  </p>
                )}

                {transactionConfirmed && transactionHash && (
                  <div className="transaction-proof">
                    <div className="proof-header">
                      <span className="proof-icon">✓</span>

                      <div>
                        <strong>Payment Confirmed</strong>

                        <p>
                          The transaction was confirmed and
                          finalized on Arc Mainnet.
                        </p>
                      </div>
                    </div>

                    <div className="proof-grid">
                      <div>
                        <span>Amount</span>
                        <strong>
                          {transactionSnapshot?.amount ?? result?.amount} USDC
                        </strong>
                      </div>

                      <div>
                        <span>Network</span>
                        <strong>Arc Mainnet</strong>
                      </div>

                      <div>
                        <span>Status</span>
                        <strong>Finalized</strong>
                      </div>
                    </div>

                    <div className="transaction-hash">
                      <span>Transaction Hash</span>

                      <p>{transactionHash}</p>
                    </div>

                    <a
                      className="explorer-button"
                      href={`https://arc-scan.org/tx/${transactionHash}`}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      View Transaction on ArcScan ↗
                    </a>
                  </div>
                )}
              </div>
            )}
          </section>
        )}

        <section className="verified-proof">
          <div>
            <span className="proof-label">
              HISTORICAL ON-CHAIN DEMO PROOF
            </span>

            <h2>Example USDC payment on Arc</h2>

            <p>
              This historical 0.01 USDC demo transaction was successfully
              confirmed on Arc Mainnet. It is provided as an example of
              verifiable on-chain payment proof, not as a transaction from
              your current session.
            </p>
            
          </div>

          <div className="verified-details">
            <div>
              <span>Status</span>
              <strong>Success · Finalized</strong>
            </div>

            <div>
              <span>Block</span>
              <strong>22,071,614</strong>
            </div>

            <div>
              <span>Recipient</span>
              <strong>
                {TEST_RECIPIENT.slice(0, 6)}...
                {TEST_RECIPIENT.slice(-4)}
              </strong>
            </div>

            <div>
              <span>Transaction</span>
              <strong>
                {VERIFIED_TX_HASH.slice(0, 10)}...
                {VERIFIED_TX_HASH.slice(-8)}
              </strong>
            </div>
          </div>

          <a
            className="explorer-button"
            href={ARCSCAN_TX_URL}
            target="_blank"
            rel="noopener noreferrer"
          >
            Verify on ArcScan ↗
          </a>
        </section>
        <Cis8Registration />
        <Cis8Verification metaMaskAddress={wallet} />

        <section className="info-grid">
          <div className="card">
            <h3>🛡 Policy Check</h3>

            <p>
              Every request is checked against spending rules
              before execution.
            </p>
          </div>

          <div className="card">
            <h3>👤 Human Approval</h3>

            <p>
              Sensitive transactions require confirmation
              before execution.
            </p>
          </div>

          <div className="card">
            <h3>⚡ Arc Transaction</h3>

            <p>
              Approved payments are executed on Arc with a
              clear, verifiable transaction record.
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}

export default App;
