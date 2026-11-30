import { api } from "./api";
import { USE_REMOTE_API, wait } from "./resource";

export type PaymentMethod = "BANK_TRANSFER" | "MOBILE_MONEY" | "CASH" | "CARD";

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  MOBILE_MONEY: "Mobile Money (Telebirr / M-PESA)",
  CARD: "Debit / Credit Card",
  BANK_TRANSFER: "Bank Transfer",
  CASH: "Cash at the finance office"
};

export type InitiatePaymentResult = {
  gateway: string;
  checkoutUrl: string | null;
  manual: boolean;
};

export type InitiatePaymentInput = {
  invoiceId: string | number;
  paymentMethod: PaymentMethod;
  referenceNumber?: string;
  notes?: string;
};

/**
 * Start a payment for an invoice. Returns a hosted checkout URL when an online
 * gateway is configured on the server, otherwise the payment is recorded for
 * manual verification and `manual` is true.
 */
export async function initiatePayment(input: InitiatePaymentInput): Promise<InitiatePaymentResult> {
  if (!USE_REMOTE_API) {
    await wait(200);
    return { gateway: "manual", checkoutUrl: null, manual: true };
  }
  const { data } = await api.post("/payments/initiate/", {
    invoice: Number(input.invoiceId),
    paymentMethod: input.paymentMethod,
    referenceNumber: input.referenceNumber ?? "",
    notes: input.notes ?? ""
  });
  return {
    gateway: String(data.gateway ?? "manual"),
    checkoutUrl: data.checkoutUrl ?? null,
    manual: Boolean(data.manual)
  };
}
