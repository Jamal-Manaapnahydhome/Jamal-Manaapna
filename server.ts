import 'dotenv/config';
import crypto from 'crypto';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import nodemailer from 'nodemailer';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const BUSINESS_PHONE_DISPLAY = '+91 97011 88594';
const BUSINESS_EMAIL = 'info@manaapnahydhome.in';
const BUSINESS_WHATSAPP_DIGITS =
  (process.env.WHATSAPP_NOTIFY_PHONE || '919701188594').replace(/\D/g, '') || '919701188594';
const WHATSAPP_PHONE_NUMBER_ID = '1597755693413985';

// Read public Firebase Web API key from applet config to verify Firebase ID tokens server-side
let FIREBASE_WEB_API_KEY = process.env.FIREBASE_API_KEY?.trim() || '';
try {
  const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
  if (!FIREBASE_WEB_API_KEY && fs.existsSync(cfgPath)) {
    const parsedCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { apiKey?: string };
    FIREBASE_WEB_API_KEY = parsedCfg.apiKey?.trim() || '';
  }
} catch {
  // Ignore config read error; upload route will report clearly if missing
}

const PROPERTY_UPLOAD_DIR = path.resolve(__dirname, 'uploads', 'property-photos');
const PROPERTY_PHOTO_MAX_BYTES = 2 * 1024 * 1024; // 2 MB decoded max per compressed photo
const SAFE_PHOTO_FILENAME_REGEX = /^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/;
fs.mkdirSync(PROPERTY_UPLOAD_DIR, { recursive: true });

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Dedicated v1beta client required for Gemini 3.8 TTS voice generation
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

// Simple in-memory per-IP rate limiter for AI endpoints
const rateBucket = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = rateBucket.get(ip);
  if (!entry || now > entry.resetAt) {
    rateBucket.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) {
    return false;
  }
  entry.count += 1;
  return true;
}

// Separate per-IP limiter for OTP send/verify routes to curb abuse
const otpIpBucket = new Map<string, { count: number; resetAt: number }>();
const OTP_IP_MAX = 15;
const OTP_IP_WINDOW_MS = 10 * 60_000;

function checkOtpIpLimit(ip: string): boolean {
  const now = Date.now();
  const entry = otpIpBucket.get(ip);
  if (!entry || now > entry.resetAt) {
    otpIpBucket.set(ip, { count: 1, resetAt: now + OTP_IP_WINDOW_MS });
    return true;
  }
  if (entry.count >= OTP_IP_MAX) {
    return false;
  }
  entry.count += 1;
  return true;
}

// In-memory OTP store (hashed only, never plaintext)
const OTP_SECRET = process.env.OTP_SECRET?.trim() || crypto.randomBytes(32).toString('hex');
const OTP_TTL_MS = 5 * 60_000;
const OTP_COOLDOWN_MS = 30_000;
const OTP_MAX_ATTEMPTS = 5;

interface OtpEntry {
  codeHash: string;
  expiresAt: number;
  attempts: number;
  lastSentAt: number;
  channel: 'whatsapp' | 'sms' | 'demo';
}

const otpStore = new Map<string, OtpEntry>();

function pruneExpiredOtps(): void {
  const now = Date.now();
  for (const [key, entry] of otpStore.entries()) {
    if (now > entry.expiresAt) {
      otpStore.delete(key);
    }
  }
}

function hashOtp(phoneDigits: string, code: string): string {
  return crypto
    .createHmac('sha256', OTP_SECRET)
    .update(`${phoneDigits}:${code}`)
    .digest('hex');
}

function safeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function createVerificationToken(phoneDigits: string): string {
  const payload = Buffer.from(
    JSON.stringify({
      phoneDigits,
      exp: Date.now() + 15 * 60_000,
      nonce: crypto.randomBytes(8).toString('hex'),
    }),
    'utf8'
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', OTP_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

function verifyVerificationToken(
  token: string
): { phoneDigits: string; exp: number } | null {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expectedSig = crypto
    .createHmac('sha256', OTP_SECRET)
    .update(payload)
    .digest('base64url');
  const bufSig = Buffer.from(sig, 'utf8');
  const bufExpected = Buffer.from(expectedSig, 'utf8');
  if (bufSig.length !== bufExpected.length || !crypto.timingSafeEqual(bufSig, bufExpected)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      phoneDigits?: unknown;
      exp?: unknown;
    };
    if (
      typeof parsed.phoneDigits !== 'string' ||
      typeof parsed.exp !== 'number' ||
      Date.now() > parsed.exp
    ) {
      return null;
    }
    return { phoneDigits: parsed.phoneDigits, exp: parsed.exp };
  } catch {
    return null;
  }
}

// --- PhonePe Standard Checkout v2 Configuration & Helpers ---
const PHONEPE_PLAN_SPECS: Record<
  string,
  { id: 'starter_1m' | 'standard_2m' | 'value_3m'; label: string; amountInr: number; durationDays: number; contactLimit: number }
> = {
  starter_1m: { id: 'starter_1m', label: 'Starter Plan (1 Month)', amountInr: 235, durationDays: 30, contactLimit: 10 },
  standard_2m: { id: 'standard_2m', label: 'Standard Plan (2 Months)', amountInr: 471, durationDays: 60, contactLimit: 30 },
  value_3m: { id: 'value_3m', label: 'Value Plan (3 Months)', amountInr: 589, durationDays: 90, contactLimit: 50 },
};

function getPhonePeEnv(): 'sandbox' | 'production' {
  return process.env.PHONEPE_ENV?.trim().toLowerCase() === 'production'
    ? 'production'
    : 'sandbox';
}

function isPhonePeConfigured(): boolean {
  return Boolean(
    process.env.PHONEPE_CLIENT_ID?.trim() &&
      process.env.PHONEPE_CLIENT_SECRET?.trim()
  );
}

function getPhonePeBaseUrls(): { authUrl: string; pgBaseUrl: string } {
  if (getPhonePeEnv() === 'production') {
    return {
      authUrl: 'https://api.phonepe.com/apis/identity-manager/v1/oauth/token',
      pgBaseUrl: 'https://api.phonepe.com/apis/pg',
    };
  }
  return {
    authUrl: 'https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token',
    pgBaseUrl: 'https://api-preprod.phonepe.com/apis/pg-sandbox',
  };
}

let cachedPhonePeToken: { accessToken: string; expiresAtMs: number; env: string } | null = null;

async function getPhonePeAccessToken(): Promise<string> {
  const env = getPhonePeEnv();
  if (
    cachedPhonePeToken &&
    cachedPhonePeToken.env === env &&
    Date.now() < cachedPhonePeToken.expiresAtMs - 60_000
  ) {
    return cachedPhonePeToken.accessToken;
  }

  const clientId = process.env.PHONEPE_CLIENT_ID?.trim() || '';
  const clientSecret = process.env.PHONEPE_CLIENT_SECRET?.trim() || '';
  const clientVersion = process.env.PHONEPE_CLIENT_VERSION?.trim() || '1';
  if (!clientId || !clientSecret) {
    throw new Error('PhonePe credentials are not configured yet.');
  }

  const { authUrl } = getPhonePeBaseUrls();
  const body = new URLSearchParams({
    client_id: clientId,
    client_secret: clientSecret,
    client_version: clientVersion,
    grant_type: 'client_credentials',
  });

  const resp = await fetch(authUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: body.toString(),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    console.error('PhonePe OAuth error:', resp.status, errText.slice(0, 300));
    throw new Error('Could not authenticate with PhonePe. Check your PhonePe Client ID & Secret.');
  }

  const data = (await resp.json()) as {
    access_token?: string;
    expires_at?: number;
    expires_in?: number;
  };
  if (!data.access_token) {
    throw new Error('PhonePe did not return an access token.');
  }

  const expiresAtMs =
    typeof data.expires_at === 'number' && data.expires_at > 1_000_000_000
      ? data.expires_at > 1_000_000_000_000
        ? data.expires_at
        : data.expires_at * 1000
      : Date.now() + (typeof data.expires_in === 'number' ? data.expires_in * 1000 : 30 * 60_000);

  cachedPhonePeToken = {
    accessToken: data.access_token,
    expiresAtMs,
    env,
  };
  return data.access_token;
}

interface PendingPhonePeOrder {
  merchantOrderId: string;
  uid: string;
  planId: 'starter_1m' | 'standard_2m' | 'value_3m';
  amountInr: number;
  createdAtMs: number;
}

const phonepeOrders = new Map<string, PendingPhonePeOrder>();

function pruneOldPhonePeOrders(): void {
  const cutoff = Date.now() - 24 * 60 * 60_000;
  for (const [key, order] of phonepeOrders.entries()) {
    if (order.createdAtMs < cutoff) {
      phonepeOrders.delete(key);
    }
  }
}

function resolveTrustedAppOrigin(req: Request): string {
  const envUrl = process.env.APP_URL?.trim();
  if (envUrl && /^https?:\/\/[^/]+/.test(envUrl) && !envUrl.includes('MY_APP_URL')) {
    return envUrl.replace(/\/+$/, '');
  }
  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  const proto = forwardedProto === 'https' || req.secure ? 'https' : 'http';
  const host = (req.get('x-forwarded-host') || req.get('host') || `localhost:${PORT}`).split(',')[0].trim();
  const safeHost = /^[a-zA-Z0-9.-]+(:\d+)?$/.test(host) ? host : `localhost:${PORT}`;
  return `${proto}://${safeHost}`;
}

function maskPhoneDigits(digits: string): string {
  if (digits.length < 4) return '••••';
  const last4 = digits.slice(-4);
  if (digits.startsWith('91') && digits.length === 12) {
    return `+91 ••••••${last4}`;
  }
  return `+${digits.slice(0, Math.max(1, digits.length - 6))}••••${last4}`;
}

const uploadRateBucket = new Map<string, { count: number; resetAt: number }>();
const UPLOAD_RATE_MAX = 40;
const UPLOAD_RATE_WINDOW_MS = 10 * 60_000;

function checkUploadRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = uploadRateBucket.get(key);
  if (!entry || now > entry.resetAt) {
    uploadRateBucket.set(key, { count: 1, resetAt: now + UPLOAD_RATE_WINDOW_MS });
    return true;
  }
  if (entry.count >= UPLOAD_RATE_MAX) {
    return false;
  }
  entry.count += 1;
  return true;
}

function detectImageExtension(buf: Buffer): { ext: 'jpg' | 'png' | 'webp'; mimeType: string } | null {
  if (buf.length < 12) return null;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return { ext: 'jpg', mimeType: 'image/jpeg' };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return { ext: 'png', mimeType: 'image/png' };
  }
  // WebP: RIFF....WEBP
  if (
    buf.toString('ascii', 0, 4) === 'RIFF' &&
    buf.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { ext: 'webp', mimeType: 'image/webp' };
  }
  return null;
}

async function verifyFirebaseIdToken(
  idToken: string
): Promise<{ uid: string; emailVerified: boolean } | null> {
  if (!FIREBASE_WEB_API_KEY || !idToken || idToken.length > 4096) return null;
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_WEB_API_KEY)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      }
    );
    if (!resp.ok) return null;
    const data = (await resp.json()) as {
      users?: Array<{ localId?: string; emailVerified?: boolean }>;
    };
    const user = data.users?.[0];
    if (!user?.localId) return null;
    return { uid: user.localId, emailVerified: Boolean(user.emailVerified) };
  } catch {
    return null;
  }
}

function cleanText(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().replace(/\s+/g, ' ').slice(0, maxLen);
}

function cleanEmail(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim().slice(0, 120);
  if (/[\r\n]/.test(trimmed)) return '';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return '';
  return trimmed;
}

function escapeXml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function normalizeIndianPhoneDigits(raw: string): string {
  const digits = raw.replace(/\D/g, '');
  if (digits.length === 10) return `91${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return '';
}

function isWhatsAppConfigured(): boolean {
  return Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN?.trim() &&
      WHATSAPP_PHONE_NUMBER_ID
  );
}

function isSmtpConfigured(): boolean {
  return Boolean(
    process.env.SMTP_HOST?.trim() &&
      process.env.SMTP_USER?.trim() &&
      process.env.SMTP_PASS?.trim()
  );
}

function isTwilioConfigured(): boolean {
  return Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      process.env.TWILIO_FROM_NUMBER?.trim()
  );
}

async function sendWhatsAppCloudMessage(params: {
  toDigits: string;
  bodyText: string;
}): Promise<{ ok: boolean; error?: string }> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  const phoneNumberId = WHATSAPP_PHONE_NUMBER_ID;
  if (!token || !phoneNumberId) {
    return { ok: false, error: 'not_configured' };
  }

  try {
    const resp = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: params.toDigits,
          type: 'text',
          text: {
            preview_url: false,
            body: params.bodyText.slice(0, 4000),
          },
        }),
      }
    );
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      console.error('WhatsApp Cloud API error:', resp.status, text.slice(0, 300));
      return { ok: false, error: `whatsapp_http_${resp.status}` };
    }
    return { ok: true };
  } catch (err) {
    console.error('WhatsApp Cloud API request failed:', err);
    return { ok: false, error: 'whatsapp_network_error' };
  }
}

async function sendSmtpEmail(params: {
  to: string;
  subject: string;
  text: string;
  replyTo?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT) || 465;
  const user = process.env.SMTP_USER?.trim();
  const pass = process.env.SMTP_PASS?.trim();
  const from = process.env.SMTP_FROM?.trim() || `manaapnahydhome.in <${BUSINESS_EMAIL}>`;

  if (!host || !user || !pass) {
    return { ok: false, error: 'not_configured' };
  }

  try {
    const transporter = nodemailer.createTransport({
      host,
      port,
      secure: port === 465,
      auth: { user, pass },
    });
    await transporter.sendMail({
      from,
      to: params.to,
      subject: params.subject.replace(/[\r\n]+/g, ' ').slice(0, 180),
      text: params.text.slice(0, 6000),
      ...(params.replyTo ? { replyTo: params.replyTo } : {}),
    });
    return { ok: true };
  } catch (err) {
    console.error('SMTP send error:', err);
    return { ok: false, error: 'smtp_send_failed' };
  }
}

async function placeTwilioVoiceCall(params: {
  toDigits: string;
  voiceScript: string;
}): Promise<{ ok: boolean; error?: string }> {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_FROM_NUMBER?.trim();
  if (!sid || !token || !from) {
    return { ok: false, error: 'not_configured' };
  }

  const safeScript = escapeXml(params.voiceScript.slice(0, 1000));
  const twiml = `<?xml version="1.0" encoding="UTF-8"?><Response><Pause length="1"/><Say voice="Polly.Aditi" language="en-IN">${safeScript}</Say><Pause length="1"/><Say voice="Polly.Aditi" language="en-IN">Thank you for choosing manaapnahydhome dot in. Goodbye.</Say></Response>`;

  try {
    const authHeader = Buffer.from(`${sid}:${token}`).toString('base64');
    const body = new URLSearchParams({
      To: `+${params.toDigits}`,
      From: from,
      Twiml: twiml,
    });
    const resp = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Calls.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      }
    );
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      console.error('Twilio Voice API error:', resp.status, text.slice(0, 300));
      return { ok: false, error: `twilio_http_${resp.status}` };
    }
    return { ok: true };
  } catch (err) {
    console.error('Twilio Voice API request failed:', err);
    return { ok: false, error: 'twilio_network_error' };
  }
}

async function sendTwilioSms(params: {
  toDigits: string;
  bodyText: string;
}): Promise<{ ok: boolean; error?: string }> {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const from = process.env.TWILIO_FROM_NUMBER?.trim();
  if (!sid || !token || !from) {
    return { ok: false, error: 'not_configured' };
  }

  try {
    const authHeader = Buffer.from(`${sid}:${token}`).toString('base64');
    const body = new URLSearchParams({
      To: `+${params.toDigits}`,
      From: from,
      Body: params.bodyText.slice(0, 320),
    });
    const resp = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${authHeader}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: body.toString(),
      }
    );
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      console.error('Twilio SMS API error:', resp.status, text.slice(0, 300));
      return { ok: false, error: `twilio_sms_http_${resp.status}` };
    }
    return { ok: true };
  } catch (err) {
    console.error('Twilio SMS API request failed:', err);
    return { ok: false, error: 'twilio_sms_network_error' };
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Route-scoped higher JSON limit only for authenticated property photo uploads
  app.post(
    '/api/uploads/property-photo',
    express.json({ limit: '4mb' }),
    async (req: Request, res: Response) => {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (!checkUploadRateLimit(`ip:${clientIp}`)) {
        res.status(429).json({
          error: 'Too many photo uploads right now. Please wait a few minutes and try again.',
        });
        return;
      }

      const authHeader = req.headers.authorization || '';
      const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
      if (!idToken) {
        res.status(401).json({ error: 'Please sign in before uploading property photos.' });
        return;
      }

      const verifiedUser = await verifyFirebaseIdToken(idToken);
      if (!verifiedUser) {
        res.status(401).json({ error: 'Your sign-in session expired. Please sign in again.' });
        return;
      }

      if (!checkUploadRateLimit(`uid:${verifiedUser.uid}`)) {
        res.status(429).json({
          error: 'Upload limit reached. Please wait a few minutes before adding more photos.',
        });
        return;
      }

      const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl.trim() : '';
      const match = /^data:(image\/(?:jpeg|jpg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
      if (!match) {
        res.status(400).json({ error: 'Only JPG, PNG, or WebP property photos are allowed.' });
        return;
      }

      const buffer = Buffer.from(match[2], 'base64');
      if (buffer.length < 64) {
        res.status(400).json({ error: 'The selected image appears to be empty or corrupted.' });
        return;
      }
      if (buffer.length > PROPERTY_PHOTO_MAX_BYTES) {
        res.status(413).json({
          error: 'Image is too large after compression (max 2 MB per photo).',
        });
        return;
      }

      const detected = detectImageExtension(buffer);
      if (!detected) {
        res.status(400).json({
          error: 'Invalid image file. Please choose a real JPG, PNG, or WebP photo.',
        });
        return;
      }

      const filename = `prop-${Date.now().toString(36)}-${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}.${detected.ext}`;
      const targetPath = path.resolve(PROPERTY_UPLOAD_DIR, filename);
      if (!targetPath.startsWith(PROPERTY_UPLOAD_DIR + path.sep)) {
        res.status(400).json({ error: 'Invalid upload destination.' });
        return;
      }

      try {
        await fs.promises.writeFile(targetPath, buffer);
        res.status(201).json({
          url: `/api/uploads/property-photos/${filename}`,
          mimeType: detected.mimeType,
          sizeBytes: buffer.length,
        });
      } catch (err) {
        console.error('Property photo write failed:', err);
        res.status(500).json({ error: 'Could not save photo right now. Please try again.' });
      }
    }
  );

  // Serve uploaded property photos safely with strict filename validation
  app.get('/api/uploads/property-photos/:filename', (req: Request, res: Response) => {
    const filename = req.params.filename || '';
    if (!SAFE_PHOTO_FILENAME_REGEX.test(filename)) {
      res.status(400).send('Invalid file name');
      return;
    }

    const filePath = path.resolve(PROPERTY_UPLOAD_DIR, filename);
    if (!filePath.startsWith(PROPERTY_UPLOAD_DIR + path.sep)) {
      res.status(403).send('Forbidden');
      return;
    }

    if (!fs.existsSync(filePath)) {
      res.status(404).send('Photo not found');
      return;
    }

    const ext = path.extname(filename).toLowerCase();
    const contentType =
      ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';

    res.setHeader('Content-Type', contentType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.sendFile(filePath);
  });

  app.use(express.json({ limit: '64kb' }));
  app.use(express.urlencoded({ extended: false, limit: '64kb' }));

  app.get('/api/contact-config', (_req: Request, res: Response) => {
    res.json({
      businessPhoneDisplay: BUSINESS_PHONE_DISPLAY,
      businessEmail: BUSINESS_EMAIL,
      businessWhatsappDigits: BUSINESS_WHATSAPP_DIGITS,
      whatsappAutoSendEnabled: isWhatsAppConfigured(),
      emailAutoSendEnabled: isSmtpConfigured(),
      voiceAutoCallEnabled: isTwilioConfigured(),
      whatsappOtpEnabled: isWhatsAppConfigured(),
      smsOtpEnabled: isTwilioConfigured(),
      phonepeEnabled: isPhonePeConfigured(),
      phonepeEnv: getPhonePeEnv(),
    });
  });

  // Create PhonePe Standard Checkout v2 payment session (server-verified plan price)
  app.post('/api/payments/phonepe/create', async (req: Request, res: Response) => {
    if (!isPhonePeConfigured()) {
      res.status(503).json({
        error: 'PhonePe gateway credentials are not configured yet. Add PHONEPE_CLIENT_ID and PHONEPE_CLIENT_SECRET in Settings > Secrets.',
      });
      return;
    }

    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const verifiedUser = idToken ? await verifyFirebaseIdToken(idToken) : null;
    if (!verifiedUser) {
      res.status(401).json({ error: 'Please sign in before starting payment.' });
      return;
    }

    const otpToken = typeof req.body?.otpVerificationToken === 'string' ? req.body.otpVerificationToken : '';
    if (!verifyVerificationToken(otpToken)) {
      res.status(400).json({ error: 'Please verify your mobile number with OTP first.' });
      return;
    }

    const planId = typeof req.body?.planId === 'string' ? req.body.planId : '';
    const plan = PHONEPE_PLAN_SPECS[planId];
    if (!plan) {
      res.status(400).json({ error: 'Selected plan is invalid.' });
      return;
    }

    pruneOldPhonePeOrders();
    const merchantOrderId = `MHH-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
    const amountPaise = Math.round(plan.amountInr * 100);
    const origin = resolveTrustedAppOrigin(req);
    const redirectUrl = `${origin}/?phonepe_order=${encodeURIComponent(merchantOrderId)}`;

    try {
      const accessToken = await getPhonePeAccessToken();
      const { pgBaseUrl } = getPhonePeBaseUrls();
      const payResp = await fetch(`${pgBaseUrl}/checkout/v2/pay`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `O-Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          merchantOrderId,
          amount: amountPaise,
          expireAfter: 1200,
          paymentFlow: {
            type: 'PG_CHECKOUT',
            message: `manaapnahydhome.in ${plan.label}`,
            merchantUrls: {
              redirectUrl,
            },
          },
          metaInfo: {
            udf1: verifiedUser.uid,
            udf2: plan.id,
          },
        }),
      });

      const payData = (await payResp.json().catch(() => ({}))) as {
        orderId?: string;
        state?: string;
        redirectUrl?: string;
        message?: string;
      };

      if (!payResp.ok || !payData.redirectUrl || !payData.redirectUrl.startsWith('https://')) {
        console.error('PhonePe create pay error:', payResp.status, payData.message || '');
        res.status(502).json({
          error: payData.message || 'Could not start PhonePe checkout right now. Please try again.',
        });
        return;
      }

      phonepeOrders.set(merchantOrderId, {
        merchantOrderId,
        uid: verifiedUser.uid,
        planId: plan.id,
        amountInr: plan.amountInr,
        createdAtMs: Date.now(),
      });

      res.json({
        merchantOrderId,
        orderId: payData.orderId || merchantOrderId,
        redirectUrl: payData.redirectUrl,
        environment: getPhonePeEnv(),
        amountInr: plan.amountInr,
      });
    } catch (err) {
      console.error('PhonePe checkout initiation failed:', err);
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Unable to connect to PhonePe right now.',
      });
    }
  });

  // Verify PhonePe order status server-to-server before activating any plan
  app.get('/api/payments/phonepe/status/:merchantOrderId', async (req: Request, res: Response) => {
    if (!isPhonePeConfigured()) {
      res.status(503).json({ error: 'PhonePe gateway is not configured.' });
      return;
    }

    const authHeader = req.headers.authorization || '';
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    const verifiedUser = idToken ? await verifyFirebaseIdToken(idToken) : null;
    if (!verifiedUser) {
      res.status(401).json({ error: 'Please sign in to verify your payment.' });
      return;
    }

    const merchantOrderId = req.params.merchantOrderId || '';
    if (!/^MHH-[A-Z0-9-]{6,60}$/.test(merchantOrderId)) {
      res.status(400).json({ error: 'Invalid PhonePe order reference.' });
      return;
    }

    const cachedOrder = phonepeOrders.get(merchantOrderId);
    if (cachedOrder && cachedOrder.uid !== verifiedUser.uid) {
      res.status(403).json({ error: 'This payment order belongs to a different account.' });
      return;
    }

    try {
      const accessToken = await getPhonePeAccessToken();
      const { pgBaseUrl } = getPhonePeBaseUrls();
      const statusResp = await fetch(
        `${pgBaseUrl}/checkout/v2/order/${encodeURIComponent(merchantOrderId)}/status`,
        {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `O-Bearer ${accessToken}`,
          },
        }
      );

      if (!statusResp.ok) {
        const text = await statusResp.text().catch(() => '');
        console.error('PhonePe status check error:', statusResp.status, text.slice(0, 300));
        res.status(502).json({ error: 'Could not verify payment status with PhonePe right now.' });
        return;
      }

      const data = (await statusResp.json()) as {
        orderId?: string;
        state?: string;
        amount?: number;
        metaInfo?: { udf1?: string; udf2?: string };
      };

      const ownerUid = cachedOrder?.uid || data.metaInfo?.udf1 || '';
      const planId = cachedOrder?.planId || data.metaInfo?.udf2 || '';
      const plan = PHONEPE_PLAN_SPECS[planId];

      if (!plan || ownerUid !== verifiedUser.uid) {
        res.status(403).json({ error: 'Payment order details did not match your account.' });
        return;
      }

      const expectedPaise = Math.round(plan.amountInr * 100);
      const amountMatches = typeof data.amount === 'number' && data.amount === expectedPaise;
      const state = data.state || 'PENDING';
      const verified = state === 'COMPLETED' && amountMatches;

      res.json({
        merchantOrderId,
        orderId: data.orderId || merchantOrderId,
        state,
        planId: plan.id,
        amountInr: plan.amountInr,
        verified,
      });
    } catch (err) {
      console.error('PhonePe status verification error:', err);
      res.status(502).json({ error: 'Unable to reach PhonePe for payment verification.' });
    }
  });

  // Optional PhonePe server-to-server webhook receiver (authorization checked when configured)
  app.post('/api/payments/phonepe/webhook', (req: Request, res: Response) => {
    const webhookUser = process.env.PHONEPE_WEBHOOK_USERNAME?.trim();
    const webhookPass = process.env.PHONEPE_WEBHOOK_PASSWORD?.trim();
    if (webhookUser && webhookPass) {
      const provided = (req.headers.authorization || '').trim();
      const expected = crypto
        .createHash('sha256')
        .update(`${webhookUser}:${webhookPass}`)
        .digest('hex');
      const bufA = Buffer.from(provided, 'utf8');
      const bufB = Buffer.from(expected, 'utf8');
      if (bufA.length !== bufB.length || !crypto.timingSafeEqual(bufA, bufB)) {
        res.status(401).json({ ok: false });
        return;
      }
    }
    res.status(200).json({ ok: true });
  });

  // Send 6-digit payment verification OTP via WhatsApp Cloud API or Twilio SMS
  app.post('/api/otp/send', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkOtpIpLimit(clientIp)) {
      res.status(429).json({
        error: 'Too many OTP requests from this connection. Please wait a few minutes and try again.',
      });
      return;
    }

    const rawPhone = cleanText(req.body?.phone, 24);
    const phoneDigits = normalizeIndianPhoneDigits(rawPhone);
    if (!phoneDigits || phoneDigits.length < 11) {
      res.status(400).json({
        error: 'Please enter a valid 10-digit Indian mobile number (with or without +91).',
      });
      return;
    }

    const requestedChannel = req.body?.channel === 'sms' ? 'sms' : 'whatsapp';
    pruneExpiredOtps();

    const now = Date.now();
    const existing = otpStore.get(phoneDigits);
    if (existing && now - existing.lastSentAt < OTP_COOLDOWN_MS) {
      const waitSeconds = Math.ceil((OTP_COOLDOWN_MS - (now - existing.lastSentAt)) / 1000);
      res.status(429).json({
        error: `Please wait ${waitSeconds} seconds before requesting another OTP.`,
        retryAfterSeconds: waitSeconds,
      });
      return;
    }

    const code = String(crypto.randomInt(100000, 1000000));
    const otpBody = `Your manaapnahydhome.in payment verification OTP is ${code}. Valid for 5 minutes. Do not share this code with anyone.`;
    const maskedPhone = maskPhoneDigits(phoneDigits);

    let deliveryStatus: 'sent' | 'demo' = 'demo';
    let deliveredChannel: 'whatsapp' | 'sms' | 'demo' = 'demo';
    let message = '';

    if (requestedChannel === 'sms') {
      if (isTwilioConfigured()) {
        const smsRes = await sendTwilioSms({ toDigits: phoneDigits, bodyText: otpBody });
        if (smsRes.ok) {
          deliveryStatus = 'sent';
          deliveredChannel = 'sms';
          message = `6-digit OTP sent via SMS to ${maskedPhone}.`;
        } else {
          message = `SMS delivery to ${maskedPhone} failed right now. Try WhatsApp OTP, or use the demo test code below to continue checkout.`;
        }
      } else {
        message = `SMS OTP gateway (Twilio) is not configured yet. Switch to WhatsApp OTP for live delivery, or use the demo test code below for demo checkout.`;
      }
    } else {
      if (isWhatsAppConfigured()) {
        const waRes = await sendWhatsAppCloudMessage({ toDigits: phoneDigits, bodyText: otpBody });
        if (waRes.ok) {
          deliveryStatus = 'sent';
          deliveredChannel = 'whatsapp';
          message = `6-digit OTP sent to ${maskedPhone} on WhatsApp. Check your WhatsApp messages.`;
        } else if (isTwilioConfigured()) {
          const smsRes = await sendTwilioSms({ toDigits: phoneDigits, bodyText: otpBody });
          if (smsRes.ok) {
            deliveryStatus = 'sent';
            deliveredChannel = 'sms';
            message = `WhatsApp delivery was unavailable, so we sent your 6-digit OTP via SMS to ${maskedPhone}.`;
          } else {
            message = `Live WhatsApp/SMS delivery could not reach ${maskedPhone}. Use the demo test code below to complete demo checkout.`;
          }
        } else {
          message = `Live WhatsApp OTP could not reach ${maskedPhone} (Meta may require an approved OTP template or an existing chat window). Use the demo test code below to complete demo checkout.`;
        }
      } else if (isTwilioConfigured()) {
        const smsRes = await sendTwilioSms({ toDigits: phoneDigits, bodyText: otpBody });
        if (smsRes.ok) {
          deliveryStatus = 'sent';
          deliveredChannel = 'sms';
          message = `6-digit OTP sent via SMS to ${maskedPhone}.`;
        } else {
          message = `Live OTP delivery failed for ${maskedPhone}. Use the demo test code below to complete demo checkout.`;
        }
      } else {
        message = `No live WhatsApp or SMS gateway is configured yet. Use the demo test code below to test OTP checkout.`;
      }
    }

    otpStore.set(phoneDigits, {
      codeHash: hashOtp(phoneDigits, code),
      expiresAt: now + OTP_TTL_MS,
      attempts: 0,
      lastSentAt: now,
      channel: deliveredChannel,
    });

    res.json({
      ok: true,
      deliveryStatus,
      channel: deliveredChannel,
      maskedPhone,
      expiresInSeconds: OTP_TTL_MS / 1000,
      cooldownSeconds: OTP_COOLDOWN_MS / 1000,
      message,
      ...(deliveryStatus === 'demo' ? { demoCode: code } : {}),
    });
  });

  // Verify 6-digit payment OTP and return a short-lived signed confirmation token
  app.post('/api/otp/verify', (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkOtpIpLimit(clientIp)) {
      res.status(429).json({
        error: 'Too many verification attempts. Please wait a few minutes and try again.',
      });
      return;
    }

    const rawPhone = cleanText(req.body?.phone, 24);
    const phoneDigits = normalizeIndianPhoneDigits(rawPhone);
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';

    if (!phoneDigits || phoneDigits.length < 11) {
      res.status(400).json({ error: 'Invalid mobile number.' });
      return;
    }
    if (!/^\d{6}$/.test(code)) {
      res.status(400).json({ error: 'Please enter the exact 6-digit OTP code.' });
      return;
    }

    pruneExpiredOtps();
    const entry = otpStore.get(phoneDigits);
    if (!entry) {
      res.status(400).json({
        error: 'No active OTP found for this number (it may have expired). Please request a new OTP.',
      });
      return;
    }

    if (Date.now() > entry.expiresAt) {
      otpStore.delete(phoneDigits);
      res.status(400).json({ error: 'This OTP has expired. Please request a new one.' });
      return;
    }

    if (entry.attempts >= OTP_MAX_ATTEMPTS) {
      otpStore.delete(phoneDigits);
      res.status(429).json({
        error: 'Too many incorrect attempts. Please request a new OTP.',
      });
      return;
    }

    const candidateHash = hashOtp(phoneDigits, code);
    if (!safeHexEqual(entry.codeHash, candidateHash)) {
      entry.attempts += 1;
      const remaining = OTP_MAX_ATTEMPTS - entry.attempts;
      if (remaining <= 0) {
        otpStore.delete(phoneDigits);
        res.status(429).json({
          error: 'Maximum wrong attempts reached. Please request a new OTP.',
        });
        return;
      }
      res.status(400).json({
        error: `Incorrect OTP. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} remaining.`,
      });
      return;
    }

    otpStore.delete(phoneDigits);
    const verificationToken = createVerificationToken(phoneDigits);
    res.json({
      verified: true,
      verificationToken,
      phoneDigits,
      maskedPhone: maskPhoneDigits(phoneDigits),
      verifiedAt: new Date().toISOString(),
    });
  });

  // Incoming Twilio / carrier voice webhook (24/7 AI automated call answering)
  app.post('/api/voice/incoming', (_req: Request, res: Response) => {
    const greeting = escapeXml(
      `Welcome to manaapnahydhome dot in, Hyderabad and India's zero brokerage home marketplace. Property owners can list their properties completely free of cost, and home seekers pay less than a cup of chai, under thirty rupees per owner contact. Please leave your name, phone number, and preferred area after the beep, or message us on WhatsApp at 9 7 0 1 1, 8 8 5 9 4.`
    );
    const twiml = `<?xml version="1.0" encoding="UTF-8"?>
<Response>
  <Say voice="Polly.Aditi" language="en-IN">${greeting}</Say>
  <Record maxLength="60" playBeep="true" />
  <Say voice="Polly.Aditi" language="en-IN">Thank you. Our team will follow up shortly on WhatsApp and email. Goodbye.</Say>
</Response>`;
    res.setHeader('Content-Type', 'text/xml; charset=utf-8');
    res.send(twiml);
  });

  // On-demand Gemini TTS voice greeting preview (returns real playable WAV audio)
  app.post('/api/enquiries/voice-preview', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many voice requests. Please wait a minute and try again.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please check Settings > Secrets.',
      });
      return;
    }

    const script = cleanText(req.body?.script, 1000);
    if (script.length < 10) {
      res.status(400).json({ error: 'Voice script is too short to generate audio.' });
      return;
    }

    try {
      const interaction = await audioAi.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: script,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Warm, friendly, clear customer concierge speaking at a calm pace',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'en-US',
              voice: 'Kore',
            },
          ],
        },
        store: false,
      });

      const audio = interaction.output_audio;
      if (!audio?.data) {
        res.status(502).json({ error: 'Could not generate AI voice audio. Please try again.' });
        return;
      }

      res.json({
        audioBase64: audio.data,
        mimeType: audio.mime_type || 'audio/wav',
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Voice generation failed.';
      console.error('Gemini TTS error:', msg);
      res.status(502).json({
        error: msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')
          ? 'Please check your Gemini API key in Settings > Secrets.'
          : 'Could not generate the AI voice greeting right now. Please try again.',
      });
    }
  });

  // Unified AI auto-reply endpoint for WhatsApp, Email, AND Voice Call script
  app.post('/api/enquiries/auto-reply', async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (!checkRateLimit(clientIp)) {
      res.status(429).json({ error: 'Too many enquiry requests. Please wait a minute and try again.' });
      return;
    }

    if (!process.env.GEMINI_API_KEY?.trim()) {
      res.status(503).json({
        error: 'Gemini API key is not configured. Please check Settings > Secrets.',
      });
      return;
    }

    const senderName = cleanText(req.body?.senderName, 80);
    const senderPhone = cleanText(req.body?.senderPhone, 24);
    const senderEmail = cleanEmail(req.body?.senderEmail);
    const propertyTitle = cleanText(req.body?.propertyTitle, 120) || 'General Hyderabad Enquiry';
    const propertyLocality = cleanText(req.body?.propertyLocality, 60) || 'Hyderabad';
    const purpose = cleanText(req.body?.purpose, 20) || 'rent';
    const priceLabel = cleanText(req.body?.priceLabel, 40);
    const visitPreference = cleanText(req.body?.visitPreference, 60) || 'Flexible timing';
    const message = cleanText(req.body?.message, 800);

    if (senderName.length < 2) {
      res.status(400).json({ error: 'Please provide your name.' });
      return;
    }
    if (message.length < 5) {
      res.status(400).json({ error: 'Please include a short enquiry message.' });
      return;
    }

    const customerDigits = normalizeIndianPhoneDigits(senderPhone);

    const prompt = [
      `Customer name: ${senderName}`,
      `Customer phone: ${senderPhone || 'Not provided'}`,
      `Customer email: ${senderEmail || 'Not provided'}`,
      `Property: ${propertyTitle} (${propertyLocality}, ${purpose}${priceLabel ? `, ${priceLabel}` : ''})`,
      `Preferred visit slot: ${visitPreference}`,
      `Enquiry message: "${message}"`,
      '',
      'Generate tailored, warm auto-replies for all three channels: WhatsApp, Email, and a Voice Call spoken greeting.',
    ].join('\n');

    try {
      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        input: prompt,
        system_instruction: [
          'You are the automated multi-channel concierge for manaapnahydhome.in, a zero-brokerage real estate marketplace covering Hyderabad and major cities across India.',
          'Always return valid JSON matching the requested schema.',
          'Core facts to weave naturally into each reply: zero brokerage, posting a property is 100% FREE for owners, and direct owner contact plans (only for tenants/buyers looking to rent or buy) cost less than a cup of chai per contact: Rs. 235 (10 contacts / 1 month), Rs. 471 (30 contacts / 2 months), and Rs. 589 (50 contacts / 3 months), all inclusive of 18% GST.',
          `Contact desk: ${BUSINESS_PHONE_DISPLAY} (phone/WhatsApp) and ${BUSINESS_EMAIL}.`,
          'whatsappReply: 3 to 5 warm, plain everyday sentences (no markdown headers, minimal emojis).',
          'emailSubject: concise professional subject line mentioning the property/locality.',
          'emailBody: courteous plain-text email signed by the manaapnahydhome.in Team with greeting, confirmation of enquiry and preferred visit slot, plan summary, and desk contact details.',
          'voiceScript: natural spoken phone call greeting (45 to 75 words, smooth cadence, zero URLs or symbols like Rs., write "rupees", "manaapnahydhome dot in", and read phone digits clearly).',
        ].join(' '),
        generation_config: { thinking_level: 'low' },
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: {
            type: 'object',
            properties: {
              whatsappReply: { type: 'string' },
              emailSubject: { type: 'string' },
              emailBody: { type: 'string' },
              voiceScript: { type: 'string' },
            },
            required: ['whatsappReply', 'emailSubject', 'emailBody', 'voiceScript'],
          },
        },
        store: false,
      });

      const rawJson = interaction.output_text?.trim();
      if (!rawJson) {
        res.status(502).json({ error: 'The AI assistant returned an empty reply. Please try again.' });
        return;
      }

      let parsed: {
        whatsappReply: string;
        emailSubject: string;
        emailBody: string;
        voiceScript: string;
      };
      try {
        parsed = JSON.parse(rawJson);
      } catch {
        res.status(502).json({ error: 'Could not parse AI multi-channel response. Please try again.' });
        return;
      }

      const reply = cleanText(parsed.whatsappReply, 1200);
      const emailSubject = cleanText(parsed.emailSubject, 160) || `Enquiry Received — ${propertyLocality} | manaapnahydhome.in`;
      const emailBody = (parsed.emailBody || '').trim().slice(0, 4000);
      const voiceScript = cleanText(parsed.voiceScript, 1000);

      const businessAlertText = [
        `New manaapnahydhome.in Enquiry`,
        `From: ${senderName} (${senderPhone || 'No phone'}${senderEmail ? ` | ${senderEmail}` : ''})`,
        `Property: ${propertyTitle} — ${propertyLocality}`,
        `Visit: ${visitPreference}`,
        `Message: ${message}`,
        '',
        `AI WhatsApp Reply:`,
        reply,
      ].join('\n');

      // Run optional real channel deliveries in parallel
      let whatsappStatus: 'sent' | 'ready' | 'failed' = 'ready';
      let whatsappNote = 'Open WhatsApp below to send the AI reply or chat directly with our desk.';
      let emailStatus: 'sent' | 'ready' | 'failed' = 'ready';
      let emailNote = `Connect Zoho Mail SMTP credentials (SMTP_USER / SMTP_PASS) to auto-send from ${BUSINESS_EMAIL}. Until then, use the 1-tap mail buttons below.`;
      let voiceStatus: 'sent' | 'ready' | 'failed' = 'ready';
      let voiceNote = 'Click Play above to hear the real Gemini AI voice greeting. Connect Twilio Voice credentials for automatic outbound calls and 24/7 answering at /api/voice/incoming.';

      const deliveryTasks: Promise<void>[] = [];

      if (isWhatsAppConfigured()) {
        let customerSent = false;
        let businessSent = false;
        deliveryTasks.push(
          (async () => {
            const inner: Promise<void>[] = [];
            if (customerDigits) {
              inner.push(
                sendWhatsAppCloudMessage({ toDigits: customerDigits, bodyText: reply }).then((r) => {
                  customerSent = r.ok;
                })
              );
            }
            inner.push(
              sendWhatsAppCloudMessage({
                toDigits: BUSINESS_WHATSAPP_DIGITS,
                bodyText: businessAlertText,
              }).then((r) => {
                businessSent = r.ok;
              })
            );
            await Promise.all(inner);
            if (customerSent || businessSent) {
              whatsappStatus = 'sent';
              whatsappNote =
                customerSent && businessSent
                  ? `Auto-reply sent to ${senderPhone} on WhatsApp and notified ${BUSINESS_PHONE_DISPLAY}.`
                  : customerSent
                    ? `Auto-reply sent to ${senderPhone} on WhatsApp.`
                    : `Enquiry alert forwarded to ${BUSINESS_PHONE_DISPLAY} on WhatsApp.`;
            } else {
              whatsappStatus = 'failed';
              whatsappNote = 'WhatsApp delivery failed; use the direct WhatsApp buttons below to send immediately.';
            }
          })()
        );
      }

      if (isSmtpConfigured()) {
        let customerMailSent = false;
        let businessMailSent = false;
        deliveryTasks.push(
          (async () => {
            const inner: Promise<void>[] = [];
            if (senderEmail) {
              inner.push(
                sendSmtpEmail({
                  to: senderEmail,
                  subject: emailSubject,
                  text: emailBody,
                  replyTo: BUSINESS_EMAIL,
                }).then((r) => {
                  customerMailSent = r.ok;
                })
              );
            }
            inner.push(
              sendSmtpEmail({
                to: BUSINESS_EMAIL,
                subject: `New Enquiry: ${propertyLocality} (${senderName})`,
                text: `${businessAlertText}\n\nAI Email Draft Sent to Customer:\n${emailBody}`,
                replyTo: senderEmail || undefined,
              }).then((r) => {
                businessMailSent = r.ok;
              })
            );
            await Promise.all(inner);
            if (customerMailSent || businessMailSent) {
              emailStatus = 'sent';
              emailNote =
                customerMailSent && businessMailSent
                  ? `Confirmation email auto-sent to ${senderEmail} and desk notified at ${BUSINESS_EMAIL}.`
                  : customerMailSent
                    ? `Confirmation email auto-sent to ${senderEmail} from ${BUSINESS_EMAIL}.`
                    : `Enquiry alert emailed to ${BUSINESS_EMAIL}.`;
            } else {
              emailStatus = 'failed';
              emailNote = 'SMTP email delivery failed; use the 1-tap mail buttons below to send manually.';
            }
          })()
        );
      }

      if (isTwilioConfigured() && customerDigits) {
        deliveryTasks.push(
          (async () => {
            const result = await placeTwilioVoiceCall({
              toDigits: customerDigits,
              voiceScript,
            });
            if (result.ok) {
              voiceStatus = 'sent';
              voiceNote = `Automated AI voice call placed to +${customerDigits} via Twilio.`;
            } else {
              voiceStatus = 'failed';
              voiceNote = 'Automated voice call failed; play the AI voice preview above or call directly.';
            }
          })()
        );
      }

      await Promise.all(deliveryTasks);

      const customerWhatsappUrl = customerDigits
        ? `https://wa.me/${customerDigits}?text=${encodeURIComponent(reply)}`
        : null;
      const businessWhatsappUrl = `https://wa.me/${BUSINESS_WHATSAPP_DIGITS}?text=${encodeURIComponent(businessAlertText)}`;
      const customerMailtoUrl = senderEmail
        ? `mailto:${encodeURIComponent(senderEmail)}?subject=${encodeURIComponent(emailSubject)}&body=${encodeURIComponent(emailBody)}`
        : null;
      const businessMailtoUrl = `mailto:${encodeURIComponent(BUSINESS_EMAIL)}?subject=${encodeURIComponent(`Enquiry: ${propertyLocality} (${senderName})`)}&body=${encodeURIComponent(businessAlertText)}`;

      res.json({
        reply,
        emailSubject,
        emailBody,
        voiceScript,
        whatsappStatus,
        whatsappNote,
        emailStatus,
        emailNote,
        voiceStatus,
        voiceNote,
        twilioConfigured: isTwilioConfigured(),
        businessPhoneDisplay: BUSINESS_PHONE_DISPLAY,
        businessEmail: BUSINESS_EMAIL,
        customerWhatsappUrl,
        businessWhatsappUrl,
        customerMailtoUrl,
        businessMailtoUrl,
      });
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Unable to generate AI replies right now.';
      console.error('Gemini auto-reply error:', msg);
      res.status(502).json({
        error: msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')
          ? 'Please check your Gemini API key in Settings > Secrets.'
          : 'Could not generate the automatic AI replies right now. Please try again.',
      });
    }
  });

  // Serve frontend: Vite dev middleware in development, static dist in production
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd || !fs.existsSync(distDir)) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });

    // Vite 8 middlewareMode still emits an HMR WebSocket connection attempt to port 24678
    // even when hmr/ws are false. Strip only the auto-connect call while keeping all
    // client exports (updateStyle, removeStyle, injectQuery, createHotContext, ErrorOverlay).
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const transformed = await vite.transformRequest('/@vite/client');
        if (!transformed?.code) {
          next();
          return;
        }
        const patched = transformed.code
          .replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket disabled in preview */'
          )
          .replace(
            'else throw new SendBeforeConnectError("send was called before connect");',
            'else return;'
          )
          .replace(
            'else throw new SendBeforeConnectError("invoke was called before connect");',
            'else return;'
          );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-store');
        res.send(patched);
      } catch (err) {
        next(err);
      }
    });

    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`manaapnahydhome.in server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
