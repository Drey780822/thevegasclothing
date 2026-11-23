// Deploy as a Supabase Edge Function. Keep PayFast credentials in function
// secrets, never in the browser. The client should call this after the server
// creates the order and a pending payment record.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { createHash } from 'node:crypto';

const cors = { 'Access-Control-Allow-Origin': Deno.env.get('SITE_URL') || '', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type' };
const encode = (value: string) => encodeURIComponent(value).replace(/%20/g, '+');
const md5 = (text: string) => createHash('md5').update(text).digest('hex');

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const auth = request.headers.get('Authorization') || '';
  const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await client.auth.getUser();
  if (!user) return Response.json({ error: 'Unauthenticated' }, { status: 401, headers: cors });
  const { orderId } = await request.json();
  const { data: order } = await client.from('orders').select('*').eq('id', orderId).eq('user_id', user.id).single();
  if (!order || order.payment_status !== 'pending') return Response.json({ error: 'Order cannot be paid' }, { status: 422, headers: cors });

  const merchantId = Deno.env.get('PAYFAST_MERCHANT_ID')!;
  const merchantKey = Deno.env.get('PAYFAST_MERCHANT_KEY')!;
  const passphrase = Deno.env.get('PAYFAST_PASSPHRASE') || '';
  const paymentId = crypto.randomUUID();
  const amount = (order.deposit_due_cents / 100).toFixed(2);
  const fields: Record<string, string> = { merchant_id: merchantId, merchant_key: merchantKey, return_url: `${Deno.env.get('SITE_URL')}/order/${order.reference}`, cancel_url: `${Deno.env.get('SITE_URL')}/checkout`, notify_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/payfast-notify`, name_first: order.customer_name, email_address: order.customer_email, m_payment_id: paymentId, amount, item_name: `THEVEGASCLOTHING ${order.reference}` };
  // Field order must stay in PayFast's documented order; do not alphabetise.
  const serialized = Object.entries(fields).map(([key, value]) => `${key}=${encode(value)}`).join('&');
  const signature = md5(`${serialized}${passphrase ? `&passphrase=${encode(passphrase)}` : ''}`);
  const service = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  await service.from('payments').insert({ id: paymentId, order_id: order.id, user_id: user.id, method: 'payfast', amount_cents: order.deposit_due_cents, provider_reference: paymentId });
  const endpoint = Deno.env.get('PAYFAST_SANDBOX') === 'true' ? 'https://sandbox.payfast.co.za/eng/process' : 'https://www.payfast.co.za/eng/process';
  return Response.json({ checkoutUrl: `${endpoint}?${serialized}&signature=${signature}` }, { headers: cors });
});
