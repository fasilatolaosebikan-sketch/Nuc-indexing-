(() => {
  'use strict';
  const db = window.supabase.createClient(
    'https://trguwbxlrjbsjfkhsggf.supabase.co',
    'sb_publishable_xtGIiyp7z-rbZCrd5ObX8g_BUSCbFYM'
  );
  const $ = id => document.getElementById(id);

  // Replace the "not enabled" notice with the Pay button
  const notice = $('candidatePanel').querySelector('.card:nth-child(2) .notice');
  notice.outerHTML = `<button type="button" id="payBtn">Pay ₦360,000 with Paystack</button>
    <p class="muted">Enter your matriculation number above first. Never transfer money to personal accounts.</p>
    <p id="payMessage" class="muted" role="status"></p>`;

  const adminText = $('adminPanel').querySelector('.card:last-child .muted');
  const list = document.createElement('div');
  list.className = 'record';
  adminText.replaceWith(list);

  async function refresh(session){
    $('payMessage').textContent = '';
    list.textContent = '';
    if(!session) return;
    // Database rules return a student's own payments, or all of them for an admin
    const {data,error} = await db.from('payments')
      .select('reference,matriculation_number,user_id,paid_at')
      .order('paid_at',{ascending:false});
    if(error){ $('payMessage').textContent = list.textContent = error.message; return; }

    list.style.whiteSpace = 'pre-line';
    list.textContent = data.map(p =>
      `${p.matriculation_number}: ₦360,000, ${p.reference}, ${new Date(p.paid_at).toLocaleString()}`
    ).join('\n') || 'No payments yet.';

    const mine = data.find(p => p.user_id === session.user.id);
    if(mine){
      $('payMessage').textContent = `Payment confirmed for ${mine.matriculation_number}. Reference: ${mine.reference}`;
    }else if(new URLSearchParams(location.search).has('reference')){
      $('payMessage').textContent = 'Confirming your payment. Refresh shortly. If you were debited, do not pay again.';
    }
  }

  // setTimeout avoids a Supabase deadlock inside the auth callback
  db.auth.onAuthStateChange((_e,session) => setTimeout(() => refresh(session), 0));

  $('payBtn').onclick = async () => {
    const matric = $('matric').value.trim();
    if(!matric){ $('payMessage').textContent = 'Enter your matriculation number first.'; return; }
    $('payBtn').disabled = true;
    const {data,error} = await db.functions.invoke('paystack-init',{
      body:{matriculation_number:matric}
    });
    if(data?.url){ location.href = data.url; return; }
    const detail = await error?.context?.json?.().catch(() => null);
    $('payMessage').textContent = detail?.error || 'Could not start payment. Try again.';
    $('payBtn').disabled = false;
  };
})();
