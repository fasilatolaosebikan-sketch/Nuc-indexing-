import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const reply = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: cors });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
  const token = req.headers.get('Authorization')?.replace('Bearer ', '') ?? '';
  const { data: { user } } = await db.auth.getUser(token);
  if (!user) return reply({ error: 'Please sign in again.' }, 401);

  const { matriculation_number } = await req.json();
  const { data: candidate } = await db.from('candidates').select('matriculation_number')
    .eq('matriculation_number', matriculation_number).maybeSingle();
  if (!candidate) return reply({ error: 'Candidate not found.' }, 404);

  const { data: paid } = await db.from('payments').select('reference')
    .eq('matriculation_number', matriculation_number).eq('status', 'success').limit(1);
  if (paid?.length) return reply({ error: 'This candidate has already paid.' }, 409);

  const res = await fetch('https://api.paystack.co/transaction/initialize', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${Deno.env.get('PAYSTACK_SECRET_KEY')}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email: user.email,
      amount: 36000000, // kobo, fixed on the server
      currency: 'NGN',
      callback_url: Deno.env.get('SITE_URL'),
      metadata: { user_id: user.id, matriculation_number },
    }),
  });
  const json = await res.json();
  if (!json.status) return reply({ error: json.message }, 502);
  return reply({ url: json.data.authorization_url });
});
