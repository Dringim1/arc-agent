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

  // Require an explicit payment instruction.
  if (!/^(send|pay|transfer)\b/i.test(text)) {
    return invalid(
      "Use an explicit payment instruction beginning with Send, Pay, or Transfer."
    );
  }

  // Reject negation and cancellation.
  const negationPattern =
    /\b(?:not|never|don't|do not|cannot|can't|cancel|stop|abort)\b/i;

  if (negationPattern.test(text)) {
    return invalid(
      "Negation or cancellation language detected. Submit a clear payment instruction."
    );
  }

  // Reject conditional and approval-dependent instructions.
  const conditionalPattern =
    /\b(?:if|unless|when|whenever|after|before|once|until|while|provided|assuming|subject to|as soon as|in case|upon|pending|following|contingent)\b/i;

  if (conditionalPattern.test(text)) {
    return invalid(
      "Conditional payment instructions are not supported. Submit an unconditional payment instruction."
    );
  }

  // Reject scheduling and recurring instructions.
  const schedulingPattern =
    /\b(?:schedule|scheduled|scheduling|tomorrow|tonight|yesterday|later|next|upcoming|eventually|daily|weekly|monthly|yearly|every|each|monday|tuesday|wednesday|thursday|friday|saturday|sunday|today)\b/i;

  // Reject relative time expressions, including written numbers.
  const relativeTimePattern =
    /\b(?:in|after|within)\s+(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\s*(?:minutes?|hours?|days?|weeks?|months?|years?)\b|\b(?:at|around)\s+(?:\d{1,2}(?::\d{2})?\s*(?:am|pm)?|noon|midnight)\b/i;

  // Reject explicit calendar dates without rejecting names like May.
  const monthDatePattern =
    /\b(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2}(?:st|nd|rd|th)?\b|\b\d{1,2}(?:st|nd|rd|th)?\s+(?:of\s+)?(?:january|february|march|april|may|june|july|august|september|october|november|december)\b/i;

  const numericDatePattern =
    /\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}(?:st|nd|rd|th)?[/-]\d{1,2}(?:[/-]\d{2,4})?\b/i;

  if (
    schedulingPattern.test(text) ||
    relativeTimePattern.test(text) ||
    monthDatePattern.test(text) ||
    numericDatePattern.test(text)
  ) {
    return invalid(
      "Scheduling or date-related language detected. Only immediate payment instructions are supported."
    );
  }

  // Reject questions.
  if (text.includes("?")) {
    return invalid(
      "Questions cannot be treated as payment instructions."
    );
  }

  // Require exactly one numeric USDC amount.
  const amountPattern =
    /(^|[^\w.])([+-]?(?:[\d,]+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?)\s*USDC\b/gi;

  const matches = [...text.matchAll(amountPattern)];

  if (matches.length === 0) {
    return invalid("A valid numeric USDC amount is required.");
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