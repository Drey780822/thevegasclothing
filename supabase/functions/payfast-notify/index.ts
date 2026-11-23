// PayFast ITN endpoint. Verify the signature and amount server-side before
// writing a verified payment. Replace the signature helper with PayFast's
// current documented validation process before production deployment.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { createHash, timingSafeEqual } from 'node:crypto';

const encode = (value: string) => encodeURIComponent(value).replace(/%20/g, '+');
const signatureFor = (entries: [string, string][], passphrase: string) => {
  const params = entries.filter(([key]) => key !== 'signature').map(([key, value]) => `${key}=${encode(value)}`).join('&');
  return createHash('md5').update(`${params}${passphrase ? `&passphrase=${encode(passphrase)}` : ''}`).digest('hex');
};
const equal = (left: string, right: string) => {
  const encoder = new TextEncoder();
  const a = encoder.encode(left); const b = encoder.encode(right);
  return a.length === b.length && timingSafeEqual(a, b);
};

Deno.serve(async (request) => {
  const raw = await request.text();
  const entries = [...new URLSearchParams(raw).entries()];
  const values = Object.fromEntries(entries);
  const passphrase = Deno.env.get('PAYFAST_PASSPHRASE') || '';
  const expectedSignature = signatureFor(entries, passphrase);
  if (!values.signature || !equal(values.signature, expectedSignature)) return new Response('invalid signature', { status: 400 });
  // Confirm the notification with PayFast before changing financial state. This
  // also guards against a forged request through a proxy where source IP is not
  // available to the Edge Function. Configure your hosting/CDN IP allow-list
  // according to PayFast's published ITN ranges as a fourth, infrastructure
  // level check.
  const sandbox = Deno.env.get('PAYFAST_SANDBOX') === 'true';
  const validateUrl = sandbox ? 'https://sandbox.payfast.co.za/eng/query/validate' : 'https://www.payfast.co.za/eng/query/validate';
  const confirmation = await fetch(validateUrl, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: raw });
  if (!confirmation.ok || (await confirmation.text()).trim() !== 'VALID') return new Response('unconfirmed', { status: 400 });
  if (values.payment_status !== 'COMPLETE' || !values.m_payment_id) return new Response('ignored', { status: 400 });
  const service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { data: payment } = await service.from('payments').select('*, orders(*)').eq('id', values.m_payment_id).single();
  if (!payment || Number(values.amount_gross) * 100 !== payment.amount_cents) return new Response('amount mismatch', { status: 400 });
  if (payment.status === 'verified') return new Response('OK');
  await service.from('payments').update({ status: 'verified', verified_at: new Date().toISOString(), provider_reference: values.pf_payment_id, provider_payload: values }).eq('id', payment.id);
  await service.from('orders').update({ payment_status: 'verified', status: 'deposit_verified' }).eq('id', payment.order_id);
  await service.from('order_status_history').insert({ order_id: payment.order_id, stage: 'deposit_verified', note: 'PayFast ITN verified server-side.' });
  return new Response('OK');
});
