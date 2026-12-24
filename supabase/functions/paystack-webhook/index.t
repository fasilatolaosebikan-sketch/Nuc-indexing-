import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { createHmac } from 'node:crypto';

Deno.serve(async (req) => {
  const raw = await req.text();
  const expected = createHmac('sha512', Deno.env.get('PAYSTACK_SECRET_KEY')!).update(raw).digest('hex');
  if (req.headers.get('x-paystack-signature') !== expected) {
    return new Response('Bad signature', { status: 401 });
  }

  const { event, data } = JSON.parse(raw);
  if (event !== 'charge.success' || data.amount !== 36000000 || data.currency !== 'NGN'
      || !data.metadata?.user_id) {
    return new Response('Ignored');
  }

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const { error } = await db.from('payments').upsert({
    reference: data.reference,
    user_id: data.metadata.user_id,
    matriculation_number: data.metadata.matriculation_number,
    amount: data.amount,
    status: 'success',
    paid_at: data.paid_at,
  });
  // A non-200 reply makes Paystack retry
  return new Response(error ? 'Database error' : 'ok', { status: error ? 500 : 200 });
});
