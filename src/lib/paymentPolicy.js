export function evaluatePaymentPolicy(request) {
  const invalid = (message) => ({
    amount: null,
    status: "INVALID REQUEST",
    message,
  });

  if (typeof request !== "string" || !request.trim()) {
    return invalid("A payment request is required.");
  }

  const text = request.trim();

  // Only support explicit, immediate payment instructions.
  const supportedIntent =
    /^(send|pay|transfer)\b/i.test(text);

  if (!supportedIntent) {
    return invalid(
      "Use an explicit payment instruction beginning with Send, Pay, or Transfer."
    );
  }

  // Reject negation, cancellation, questions and scheduling language.
  if (
    /\b(not|never|don't|do not|cancel|stop|schedule|scheduled|tomorrow|later|next week|next month|question|what|how|why)\b/i.test(text) ||
    /\?\s*$/.test(text)
  ) {
    return invalid(
      "The request contains negation, cancellation, a question, or scheduling language. Submit a clear immediate payment instruction."
    );
  }

  const amountPattern =
    /(^|[^\w.])([+-]?(?:[\d,]+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*USDC\b/gi;

  const matches = [...text.matchAll(amountPattern)];

  if (matches.length === 0) {
  return invalid(
    "A valid numeric USDC amount is required."
  );
}
  if (matches.length > 1) {
    return invalid(
      "Multiple USDC amounts detected. Use only one amount."
    );
  }

  const amountText = matches[0][2];

  if (
    !/^[+-]?(?:\d+(?:\.\d{1,6})?|\.\d{1,6})$/.test(amountText)
  ) {
    return invalid(
      "Malformed USDC amount. Use a standard decimal amount with no more than 6 decimal places."
    );
  }

  const amount = Number(amountText);

  if (!Number.isFinite(amount) || amount <= 0) {
    return {
      amount,
      status: "INVALID REQUEST",
      message: "The payment amount must be greater than zero.",
    };
  }

  if (amount <= 10) {
    return {
      amount,
      status: "WITHIN POLICY",
      message: "The requested amount is within the demo spending limit.",
    };
  }

  if (amount > 50) {
    return {
      amount,
      status: "POLICY BLOCKED",
      message: "The requested amount exceeds the demo spending limit.",
    };
  }

  return {
    amount,
    status: "REVIEW REQUIRED",
    message: "The requested amount requires additional human review.",
  };
}
