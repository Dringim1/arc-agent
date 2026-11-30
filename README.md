# Arc Agent

Natural language USDC payments with policy control on Arc.

**Live Demo:** https://arc-agent-green.vercel.app
**Network:** Arc Mainnet
**Asset:** USDC

## Overview

Arc Agent is a payment MVP that allows users to describe a USDC payment in simple natural language.

Before a transaction is executed, Arc Agent checks the request against spending rules and requires human approval for sensitive transactions.

The goal is to make blockchain payments easier to understand while keeping important actions transparent and user-controlled.

## How It Works

The payment flow is:

**Natural Language Request → Policy Check → Human Approval → Arc Transaction → On-Chain Proof**

### 1. Natural Language Request

The user describes the intended payment, for example:

> Send 0.01 USDC to the test recipient

### 2. Policy Check

Arc Agent interprets the request and checks the requested amount against the configured spending policy.

Example:

* Amount: 0.01 USDC
* Decision: Within the demo spending limit

### 3. Human Approval

Sensitive transactions require explicit confirmation from the user before execution.

### 4. Arc Transaction

After approval, the USDC payment is submitted on Arc Mainnet.

### 5. Verifiable Proof

The application provides a transaction record that can be independently verified on-chain.

## Verified On-Chain Payment

A live 0.01 USDC payment has been successfully transferred and finalized on Arc Mainnet.

* **Status:** Success / Finalized
* **Block:** 22,071,614
* **Recipient:** `0x4B3c...6e9b`
* **Transaction:** `0x990040e1...c06b4b49`

The transaction can be verified through ArcScan from the live application.
## Concordium Integration: Trusted Agent Identity

Arc Agent integrates Concordium's CIS-8 identity infrastructure to establish a verifiable link between an external Arc wallet public key and a Concordium account.

### Implemented Capabilities

- Registered the Arc wallet's external public key using CIS-8 on Concordium Mainnet.
- Independently verified the registration through the CIS-8 `ownerOfKey` contract entrypoint.
- Confirmed that the registered key belongs to the intended Concordium account and has Active status.
- Implemented an application verification flow that checks the registered identity and uses a fresh wallet signature to demonstrate control of the corresponding Arc wallet.

This integration provides verifiable identity binding. It does not, by itself, establish that an AI agent is safe or that every action it performs is authorized.

## Why Arc

Arc provides the infrastructure for executing USDC payments while giving the application a clear on-chain settlement layer.

Arc Agent focuses on building a simple payment experience on top of that infrastructure:

* USDC-native payments
* Arc Mainnet execution
* Transparent transaction records
* Policy-based controls
* Human approval before sensitive actions

## Features

* 🔗 Arc Mainnet wallet connection
* 💵 USDC balance detection
* 🗣️ Natural-language payment requests
* 🛡️ Spending policy checks
* 👤 Human approval for sensitive transactions
* ⚡ USDC transaction execution on Arc
* 🔎 Verifiable on-chain payment proof
* 🌐 Production deployment with Vercel

## Technology

* React
* Vite
* JavaScript
* ethers.js
* MetaMask / browser wallet
* USDC
* Arc Mainnet
* Vercel

## Running Locally

Clone the repository:

```bash
git clone https://github.com/Dringim1/arc-agent.git
cd arc-agent
```

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Open the local URL shown by Vite.

## Project Structure

```text
arc-agent/
├── public/
├── src/
├── index.html
├── package.json
├── package-lock.json
├── vite.config.js
└── README.md
```

## Project Status

Arc Agent is a working MVP deployed on Arc Mainnet.

The production application demonstrates the complete intended flow:

**Request → Policy Check → Human Approval → Arc Payment → Verifiable Proof**

## Links

* **Live Demo:** https://arc-agent-green.vercel.app
* **GitHub:** https://github.com/Dringim1/arc-agent

## Built for Arc

Arc Agent is built as an Arc ecosystem project focused on making USDC payments more understandable, controllable, and verifiable.
