// Genie's "wait for yes" rule, in code. The model may ask to place an order, but it only
// goes through if the person said yes in a message sent after they could see the preview.
import { HIGH_VALUE_LIMIT } from "./guardrails";

const YES = /^\s*(yes|yeah|yep|yup|sure|ok(ay)?|confirm(ed)?|go ahead|do it|place (it|the order|my order)|haan?)\b/i;
const HOLD = /\b(no|not|don'?t|wait|stop|cancel|but|change|instead|remove|add)\b/i;

export const isYes = (text: string) => YES.test(text) && !HOLD.test(text);

export function checkPlaceOrder(input: {
  lastUserText: string;
  preview: { createdAt: Date; total: number } | null;
  turnStartedAt: Date;
  askedAboutLargeOrder: boolean; // an earlier turn already refused this id as a large order
}): { allowed: true; confirmLargeOrder: boolean } | { allowed: false; reason: string } {
  const { preview } = input;
  if (!preview) return { allowed: false, reason: "No such preview. Call preview_order first." };
  if (preview.createdAt >= input.turnStartedAt) {
    return { allowed: false, reason: "The user has not seen this preview yet. Show it and wait for their yes." };
  }
  if (!isYes(input.lastUserText)) {
    return { allowed: false, reason: "The user has not said yes. Ask them to reply 'yes' to place the order." };
  }
  // The model's own flag is ignored: above the limit, only a second yes sets it.
  return { allowed: true, confirmLargeOrder: preview.total > HIGH_VALUE_LIMIT && input.askedAboutLargeOrder };
}
