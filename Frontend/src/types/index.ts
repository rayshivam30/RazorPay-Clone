export type BusinessType = 'PROPRIETORSHIP' | 'PARTNERSHIP' | 'PRIVATE_LIMITED' | 'PUBLIC_LIMITED' | 'LLP' | 'TRUST';

export interface Merchant {
  id: string;
  name: string;
  email: string;
  businessName?: string;
  businessType?: BusinessType;
}

export interface LoginResponse {
  accessToken: string;
}

export interface Money {
  amountUnits: number;
  currency: string;
}

export type OrderStatus = 'CREATED' | 'PAID' | 'ATTEMPTED' | 'EXPIRED' | 'CANCELLED';

export interface Order {
  id: string;
  merchantId: string;
  amount: Money;
  status: OrderStatus;
  attempts: number;
  receipt?: string;
  notes?: Record<string, any>;
  expiresAt?: string;
  createdAt: string;
}

export interface CreateOrderRequest {
  amount: Money;
  receipt?: string;
  notes?: Record<string, any>;
  expiresAt?: string;
}

export type PaymentMethod = 'CARD' | 'UPI' | 'NETBANKING';

export type PaymentStatus =
  | 'INITIATED'
  | 'CREATED'
  | 'AUTHORIZING'
  | 'AUTHORIZED'
  | 'CAPTURING'
  | 'CAPTURED'
  | 'FAILED'
  | 'CANCELLED'
  | 'AUTH_EXPIRED'
  | 'REFUNDED'
  | 'PARTIALLY_REFUNDED'
  | 'SETTLED';

export interface Payment {
  id: string;
  orderId: string;
  merchantId: string;
  amount: Money;
  status: PaymentStatus;
  method: PaymentMethod;
  methodDetails?: Record<string, any>;
  bankReference?: string;
  errorCode?: string;
  errorDescription?: string;
  errorMessage?: string;
  createdAt: string;
  capturedAt?: string;
  refundedAt?: string;
  settledAt?: string;
}

export interface PaymentInitRequest {
  orderId: string;
  method: PaymentMethod;
  methodDetails?: Record<string, any>;
}

export interface PaymentOverview {
  totals: { attempts: number; capturedPayments: number; capturedInr: number; refundedPayments: number };
  dailyVolume: { day: string; total: number }[];
  recentPayments: Pick<Payment, 'id' | 'method' | 'status' | 'amount' | 'createdAt'>[];
}

export type RefundStatus = 'PENDING' | 'PROCESSED' | 'FAILED';

export interface Refund {
  processedAt?: string;
  bankReference?: string;
  id: string;
  paymentId: string;
  merchantId: string;
  amount: Money;
  status: RefundStatus;
  reason?: string;
  notes?: Record<string, any>;
  createdAt: string;
}

export interface RefundRequest {
  paymentId?: string;
  amount: Money;
  reason?: string;
  notes?: Record<string, any>;
}

// Environment kept as a type for ApiKey display only — not used for mode switching
export type Environment = 'TEST' | 'LIVE';

export interface ApiKey {
  id: string;
  keyId: string;
  keySecret?: string;
  environment: Environment;
  enabled?: boolean;
  createdAt?: string;
}

export interface ApiKeyCreateResponse {
  id: string;
  keyId: string;
  keySecret: string;
  environment: Environment;
}

export interface WebhookEvent {
  attempts?: number;
  lastResponseCode?: number;
  nextRetryAt?: string;
  deliveredAt?: string;
  id: string;
  merchantId: string;
  eventType: string;
  payload: string | Record<string, any>;
  targetUrl?: string;
  signature?: string;
  status: string;
  createdAt: string;
}

export interface Settlement {
  id: string;
  merchantId: string;
  grossAmount?: Money;
  refundAmount?: Money;
  netAmount?: Money;
  feeAmount?: Money;
  gstAmount?: Money;
  bankReference?: string;
  status: string;
  processedAt?: string;
  createdAt?: string;
}

export interface TokenizeRequest {
  pan: string;
  cvv: string;
  expiryMonth: number;
  expiryYear: number;
  cardHolderName?: string;
  customerId?: string;
}

export interface TokenizeResponse {
  token: string;
  lastFour: string;
  brand: string;
  expiryMonth: number;
  expiryYear: number;
  cardHolderName?: string;
}
