import type { User } from 'firebase/auth';
import type { PlanId } from '../types';

export interface PhonePeCreateResponse {
  merchantOrderId: string;
  orderId: string;
  redirectUrl: string;
  environment: 'sandbox' | 'production';
  amountInr: number;
}

export interface PhonePeStatusResponse {
  merchantOrderId: string;
  orderId: string;
  state: 'COMPLETED' | 'PENDING' | 'FAILED' | string;
  planId: PlanId;
  amountInr: number;
  verified: boolean;
}

export async function createPhonePeOrder(params: {
  user: User;
  planId: PlanId;
  otpVerificationToken: string;
}): Promise<PhonePeCreateResponse> {
  const idToken = await params.user.getIdToken();
  const resp = await fetch('/api/payments/phonepe/create', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${idToken}`,
    },
    body: JSON.stringify({
      planId: params.planId,
      otpVerificationToken: params.otpVerificationToken,
    }),
  });

  const data = (await resp.json().catch(() => ({}))) as Partial<PhonePeCreateResponse> & {
    error?: string;
  };
  if (!resp.ok || !data.redirectUrl || !data.merchantOrderId) {
    throw new Error(data.error || 'Could not start PhonePe payment right now.');
  }

  return data as PhonePeCreateResponse;
}

export async function checkPhonePeOrderStatus(params: {
  user: User;
  merchantOrderId: string;
}): Promise<PhonePeStatusResponse> {
  const idToken = await params.user.getIdToken();
  const resp = await fetch(
    `/api/payments/phonepe/status/${encodeURIComponent(params.merchantOrderId)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${idToken}`,
      },
    }
  );

  const data = (await resp.json().catch(() => ({}))) as Partial<PhonePeStatusResponse> & {
    error?: string;
  };
  if (!resp.ok || !data.state) {
    throw new Error(data.error || 'Could not verify PhonePe payment status.');
  }

  return data as PhonePeStatusResponse;
}
