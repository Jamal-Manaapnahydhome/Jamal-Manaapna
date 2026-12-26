export interface AutoReplyPayload {
  senderName: string;
  senderPhone: string;
  senderEmail?: string;
  propertyTitle: string;
  propertyLocality: string;
  purpose: string;
  priceLabel?: string;
  visitPreference: string;
  message: string;
}

export type ChannelStatus = 'sent' | 'ready' | 'failed';

export interface AutoReplyResponse {
  reply: string;
  emailSubject: string;
  emailBody: string;
  voiceScript: string;
  whatsappStatus: ChannelStatus;
  whatsappNote: string;
  emailStatus: ChannelStatus;
  emailNote: string;
  voiceStatus: ChannelStatus;
  voiceNote: string;
  twilioConfigured: boolean;
  businessPhoneDisplay: string;
  businessEmail: string;
  customerWhatsappUrl: string | null;
  businessWhatsappUrl: string;
  customerMailtoUrl: string | null;
  businessMailtoUrl: string;
}

export interface ContactConfig {
  businessPhoneDisplay: string;
  businessEmail: string;
  businessWhatsappDigits: string;
  whatsappAutoSendEnabled: boolean;
  emailAutoSendEnabled: boolean;
  voiceAutoCallEnabled: boolean;
}

export interface VoicePreviewResponse {
  audioBase64: string;
  mimeType: string;
}

export async function fetchContactConfig(): Promise<ContactConfig> {
  const resp = await fetch('/api/contact-config');
  if (!resp.ok) {
    throw new Error('Could not load contact configuration.');
  }
  return resp.json() as Promise<ContactConfig>;
}

export async function requestEnquiryAutoReply(
  payload: AutoReplyPayload
): Promise<AutoReplyResponse> {
  const resp = await fetch('/api/enquiries/auto-reply', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });

  const data = (await resp.json().catch(() => null)) as
    | (AutoReplyResponse & { error?: string })
    | null;

  if (!resp.ok) {
    throw new Error(
      data?.error || 'Could not generate the automatic AI replies right now.'
    );
  }

  if (!data?.reply) {
    throw new Error('The AI assistant returned an empty reply. Please try again.');
  }

  return data;
}

export async function requestVoicePreview(script: string): Promise<VoicePreviewResponse> {
  const resp = await fetch('/api/enquiries/voice-preview', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ script }),
  });

  const data = (await resp.json().catch(() => null)) as
    | (VoicePreviewResponse & { error?: string })
    | null;

  if (!resp.ok) {
    throw new Error(
      data?.error || 'Could not generate the AI voice greeting right now.'
    );
  }

  if (!data?.audioBase64) {
    throw new Error('The voice service returned empty audio. Please try again.');
  }

  return data;
}
