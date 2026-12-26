export type OtpChannel = 'whatsapp' | 'sms';

export interface OtpSendResponse {
  ok: boolean;
  deliveryStatus: 'sent' | 'demo';
  channel: 'whatsapp' | 'sms' | 'demo';
  maskedPhone: string;
  expiresInSeconds: number;
  cooldownSeconds: number;
  message: string;
  demoCode?: string;
}

export interface OtpVerifyResponse {
  verified: boolean;
  verificationToken: string;
  phoneDigits: string;
  maskedPhone: string;
  verifiedAt: string;
}

export interface OtpConfig {
  whatsappOtpEnabled: boolean;
  smsOtpEnabled: boolean;
  phonepeEnabled: boolean;
  phonepeEnv: 'sandbox' | 'production';
}

export async function fetchOtpConfig(): Promise<OtpConfig> {
  try {
    const resp = await fetch('/api/contact-config');
    if (!resp.ok) {
      return {
        whatsappOtpEnabled: false,
        smsOtpEnabled: false,
        phonepeEnabled: false,
        phonepeEnv: 'sandbox',
      };
    }
    const data = await resp.json();
    return {
      whatsappOtpEnabled: Boolean(data?.whatsappOtpEnabled),
      smsOtpEnabled: Boolean(data?.smsOtpEnabled),
      phonepeEnabled: Boolean(data?.phonepeEnabled),
      phonepeEnv: data?.phonepeEnv === 'production' ? 'production' : 'sandbox',
    };
  } catch {
    return {
      whatsappOtpEnabled: false,
      smsOtpEnabled: false,
      phonepeEnabled: false,
      phonepeEnv: 'sandbox',
    };
  }
}

export async function sendCheckoutOtp(
  phone: string,
  channel: OtpChannel
): Promise<OtpSendResponse> {
  const resp = await fetch('/api/otp/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, channel }),
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    const err = new Error(
      typeof data?.error === 'string'
        ? data.error
        : 'Could not send OTP right now. Please try again.'
    ) as Error & { retryAfterSeconds?: number };
    if (typeof data?.retryAfterSeconds === 'number') {
      err.retryAfterSeconds = data.retryAfterSeconds;
    }
    throw err;
  }

  return data as OtpSendResponse;
}

export async function verifyCheckoutOtp(
  phone: string,
  code: string
): Promise<OtpVerifyResponse> {
  const resp = await fetch('/api/otp/verify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone, code }),
  });

  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(
      typeof data?.error === 'string'
        ? data.error
        : 'Could not verify OTP right now. Please try again.'
    );
  }

  return data as OtpVerifyResponse;
}
