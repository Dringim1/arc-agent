import { useState } from "react";
import { ethers } from "ethers";
import "./App.css";

const ARC_CHAIN_ID = 5042;

const USDC_ADDRESS =
  "0x3600000000000000000000000000000000000000";

const USDC_ABI = [
  "function balanceOf(address account) view returns (uint256)",
  "function decimals() view returns (uint8)",
  "function transfer(address to, uint256 amount) returns (bool)",
];

const TEST_RECIPIENT =
  "0x4B3c34eE59bC67843b2A22e62F75C60CdAC56e9b";

const VERIFIED_TX_HASH =
  "0x990040e12831332ea78cde18e5638ae495ac7e40c085850c11bb73e8c06b4b49";

const ARCSCAN_TX_URL =
  `https://arc-scan.org/tx/${VERIFIED_TX_HASH}`;

function App() {
  const [request, setRequest] = useState("");
  const [recipient, setRecipient] = useState(TEST_RECIPIENT);
  const [wallet, setWallet] = useState(null);
  const [network, setNetwork] = useState("");
  const [usdcBalance, setUsdcBalance] = useState(null);
  const [result, setResult] = useState(null);
  const [approvalRequested, setApprovalRequested] = useState(false);
  const [approved, setApproved] = useState(false);
  const [transactionReady, setTransactionReady] = useState(false);
  const [transactionHash, setTransactionHash] = useState("");
  const [transactionStatus, setTransactionStatus] = useState("");
  const [walletError, setWalletError] = useState("");
  const [recipientError, setRecipientError] = useState("");

  const examples = [
    "Send 0.01 USDC to the test recipient",
    "Send 0.005 USDC to the test recipient",
    "Send 0.01 USDC to my recipient",
  ];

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

    const amountMatch = text.match(
      /(\d+(?:\.\d+)?)\s*USDC/i
    );

    const amount = amountMatch
      ? Number(amountMatch[1])
      : null;

    let status = "REVIEW REQUIRED";
    let message =
      "The request needs human review before execution.";

    if (amount !== null && amount <= 10) {
      status = "WITHIN POLICY";
      message =
        "The requested amount is within the demo spending limit.";
    } else if (amount !== null && amount > 50) {
      status = "POLICY BLOCKED";
      message =
        "The requested amount exceeds the demo spending limit.";
    }

    setResult({
      request: text,
      amount,
      status,
      message,
    });

    setApprovalRequested(false);
    setApproved(false);
    setTransactionReady(false);
    setTransactionHash("");
    setTransactionStatus("");
    setRecipientError("");
  }

  function requestApproval() {
    setApprovalRequested(true);
  }

  function approveRequest() {
    setApproved(true);
  }

  function prepareTransaction() {
    setRecipientError("");
    setTransactionStatus("");

    if (!wallet) {
      setRecipientError(
        "Connect your wallet before preparing a transaction."
      );
      return;
    }

    if (network !== "Arc Mainnet") {
      setRecipientError(
        "Your wallet must be connected to Arc Mainnet."
      );
      return;
    }

    if (!ethers.isAddress(recipient.trim())) {
      setRecipientError(
        "Invalid recipient wallet address."
      );
      return;
    }

    if (
      result?.amount === null ||
      result?.amount === undefined ||
      result.amount <= 0
    ) {
      setRecipientError(
        "Enter a valid USDC amount in your request."
      );
      return;
    }

    const balance = Number(usdcBalance);

    if (result.amount > balance) {
      setRecipientError(
        `Insufficient USDC balance. Your balance is ${balance.toFixed(
          6
        )} USDC.`
      );
      return;
    }

    setTransactionReady(true);
  }

  async function sendUSDC() {
    if (!window.ethereum) {
      setTransactionStatus(
        "MetaMask was not found."
      );
      return;
    }

    try {
      setTransactionStatus(
        "Waiting for MetaMask confirmation..."
      );

      const provider = new ethers.BrowserProvider(
        window.ethereum
      );

      const networkInfo = await provider.getNetwork();

      if (Number(networkInfo.chainId) !== ARC_CHAIN_ID) {
        setTransactionStatus(
          "Transaction stopped: switch MetaMask to Arc Mainnet."
        );
        return;
      }

      const signer = await provider.getSigner();

      const sender = await signer.getAddress();

      if (
        wallet &&
        sender.toLowerCase() !== wallet.toLowerCase()
      ) {
        setTransactionStatus(
          "The connected MetaMask account changed. Reconnect the wallet."
        );
        return;
      }

      const usdcContract = new ethers.Contract(
        USDC_ADDRESS,
        USDC_ABI,
        signer
      );

      const decimals = await usdcContract.decimals();

      const amountInUnits = ethers.parseUnits(
        result.amount.toString(),
        decimals
      );

      const balanceInUnits =
        await usdcContract.balanceOf(sender);

      if (amountInUnits > balanceInUnits) {
        setTransactionStatus(
          "Transaction stopped: insufficient USDC balance."
        );
        return;
      }

      const transaction = await usdcContract.transfer(
        recipient.trim(),
        amountInUnits
      );

      setTransactionHash(transaction.hash);

      setTransactionStatus(
        "Transaction submitted. Waiting for confirmation..."
      );

      await transaction.wait();

      const updatedBalance = await readWalletBalance(
        provider,
        sender
      );

      setUsdcBalance(updatedBalance);

      setTransactionStatus(
        "Transaction confirmed and finalized on Arc."
      );
    } catch (error) {
      console.error("USDC transaction error:", error);

      if (
        error?.code === "ACTION_REJECTED" ||
        error?.code === 4001
      ) {
        setTransactionStatus(
          "Transaction cancelled in MetaMask."
        );
      } else {
        setTransactionStatus(
          "Transaction failed or was rejected."
        );
      }
    }
  }

  function selectExample(example) {
    setRequest(example);
    setResult(null);
    setApprovalRequested(false);
    setApproved(false);
    setTransactionReady(false);
    setTransactionHash("");
    setTransactionStatus("");
    setRecipientError("");
  }

  const displayedTransactionHash =
    transactionHash || VERIFIED_TX_HASH;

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
            <strong>Wallet Connected</strong>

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

            {result.status === "WITHIN POLICY" &&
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

                <strong>
                  {result.amount} USDC
                </strong>

                <p>
                  This request has passed the demo spending
                  policy. Confirm that you want to approve it.
                </p>

                <div className="approval-actions">
                  <button
                    className="cancel-button"
                    onClick={() =>
                      setApprovalRequested(false)
                    }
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

                <div className="recipient-section">
                  <label htmlFor="recipient">
                    Recipient Wallet Address
                  </label>

                  <input
                    id="recipient"
                    type="text"
                    value={recipient}
                    onChange={(e) => {
                      setRecipient(e.target.value);
                      setRecipientError("");
                      setTransactionReady(false);
                    }}
                  />

                  {recipientError && (
                    <p className="wallet-error">
                      {recipientError}
                    </p>
                  )}
                </div>

                <button
                  className="approve-button"
                  onClick={prepareTransaction}
                >
                  Prepare Arc Transaction
                </button>
              </div>
            )}

            {transactionReady && (
              <div className="transaction-box">
                <h3>⚡ Arc Transaction</h3>

                <div className="transaction-details">
                  <p>
                    <strong>Asset:</strong> USDC
                  </p>

                  <p>
                    <strong>Amount:</strong>{" "}
                    {result.amount} USDC
                  </p>

                  <p>
                    <strong>Recipient:</strong>{" "}
                    {recipient}
                  </p>

                  <p>
                    <strong>Network:</strong> Arc Mainnet
                  </p>

                  <p>
                    <strong>Status:</strong>{" "}
                    Ready for MetaMask confirmation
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
                >
                  Send {result.amount} USDC
                </button>

                {transactionStatus && (
                  <p className="transaction-status">
                    {transactionStatus}
                  </p>
                )}

                {transactionHash && (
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
                          {result.amount} USDC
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
              VERIFIED ON-CHAIN PROOF
            </span>

            <h2>Real USDC payment on Arc</h2>

            <p>
              A live 0.01 USDC payment was successfully
              transferred and finalized on Arc Mainnet.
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