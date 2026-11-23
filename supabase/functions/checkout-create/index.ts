// The browser sends only product/variant IDs and quantities. Prices, deposits,
// stock and the order reference are calculated from the database here.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

type CartInput = { productId: string; variantId?: string; quantity: number };
type CheckoutInput = { customer: { name: string; email: string; phone: string }; delivery: Record<string, unknown>; fulfilment: 'delivery' | 'collection'; paymentMethod: 'payfast' | 'eft' | 'whatsapp_assisted'; items: CartInput[] };

Deno.serve(async (request) => {
  if (request.method !== 'POST') return new Response('Method not allowed', { status: 405 });
  const body = await request.json() as CheckoutInput;
  if (!body.items?.length || !body.customer?.email || !body.customer?.name || !body.customer?.phone) return Response.json({ error: 'Missing checkout fields' }, { status: 422 });
  const auth = request.headers.get('Authorization') || '';
  const userClient = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
  const { data: { user } } = await userClient.auth.getUser();
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const ids = [...new Set(body.items.map((item) => item.productId))];
  const { data: products } = await admin.from('products').select('id, name, price_cents, deposit_type, deposit_value, stock_quantity, is_published, product_variants(id, sku, size, colour, stock_quantity, price_adjustment_cents, is_active)').in('id', ids).eq('is_published', true).is('archived_at', null);
  if (!products || products.length !== ids.length) return Response.json({ error: 'A selected product is unavailable' }, { status: 409 });

  let subtotal = 0; let depositDue = 0;
  const lineRows = body.items.map((item) => {
    const product = products.find((row) => row.id === item.productId)!;
    const quantity = Math.floor(Number(item.quantity));
    if (!Number.isFinite(quantity) || quantity < 1) throw new Error('Invalid quantity');
    const variant = item.variantId ? product.product_variants.find((row: { id: string }) => row.id === item.variantId) : undefined;
    if (item.variantId && (!variant || !variant.is_active || variant.stock_quantity < quantity)) throw new Error('Selected variant is unavailable');
    if (!item.variantId && product.stock_quantity < quantity) throw new Error('Selected product is unavailable');
    const price = product.price_cents + (variant?.price_adjustment_cents || 0);
    const deposit = product.deposit_type === 'full' ? price : product.deposit_type === 'fixed' ? product.deposit_value : Math.round(price * product.deposit_value / 100);
    subtotal += price * quantity; depositDue += deposit * quantity;
    return { product_id: product.id, variant_id: variant?.id || null, product_name: product.name, sku: variant?.sku || null, selected_size: variant?.size || null, selected_colour: variant?.colour || null, unit_price_cents: price, quantity, deposit_cents: deposit * quantity };
  });
  if (depositDue > subtotal) return Response.json({ error: 'Invalid deposit calculation' }, { status: 422 });
  const { data: order, error: orderError } = await admin.from('orders').insert({ user_id: user?.id || null, customer_name: body.customer.name, customer_email: body.customer.email, customer_phone: body.customer.phone, delivery_address: body.delivery, fulfilment_method: body.fulfilment, subtotal_cents: subtotal, deposit_due_cents: depositDue, balance_due_cents: subtotal - depositDue, status: 'deposit_required' }).select().single();
  if (orderError) return Response.json({ error: 'Could not create order' }, { status: 500 });
  const { error: itemError } = await admin.from('order_items').insert(lineRows.map((line) => ({ ...line, order_id: order.id })));
  if (itemError) { await admin.from('orders').delete().eq('id', order.id); return Response.json({ error: 'Could not save order items' }, { status: 500 }); }
  await admin.from('order_status_history').insert({ order_id: order.id, stage: 'deposit_required', note: 'Order created; awaiting deposit.' });
  const { data: payment } = await admin.from('payments').insert({ order_id: order.id, user_id: user?.id || null, method: body.paymentMethod, amount_cents: depositDue }).select('id').single();
  return Response.json({ orderId: order.id, reference: order.reference, paymentId: payment?.id });
});
