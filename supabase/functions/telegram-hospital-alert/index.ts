import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Content-Type': 'application/json' };
const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status, headers });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers });
  if (req.method !== 'POST') return reply(405, { error: 'Method not allowed' });
  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const anon = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const token = Deno.env.get('TELEGRAM_BOT_TOKEN');
    const chatId = Deno.env.get('TELEGRAM_CHAT_ID');
    const facilityId = Deno.env.get('TELEGRAM_FACILITY_ID');
    const appUrl = Deno.env.get('TELEGRAM_APP_URL');
    if (!token || !chatId || !facilityId || !appUrl) return reply(503, { error: 'Telegram is not configured' });
    const parsedUrl = new URL(appUrl);
    if (parsedUrl.protocol !== 'https:') return reply(503, { error: 'App URL must use HTTPS' });
    const authorization = req.headers.get('Authorization') || '';
    const client = createClient(url, anon, { global: { headers: { Authorization: authorization } } });
    const { data: { user }, error: authError } = await client.auth.getUser();
    if (authError || !user) return reply(401, { error: 'Authentication required' });
    const { requestId } = await req.json();
    if (typeof requestId !== 'string') return reply(400, { error: 'Request ID required' });
    const { data: request } = await client.from('facility_requests').select('id, requested_by, request_type, target_facility_id, status').eq('id', requestId).maybeSingle();
    if (!request || request.requested_by !== user.id || request.request_type !== 'antivenom_receiving' || request.target_facility_id !== facilityId || request.status !== 'pending') {
      return reply(403, { error: 'Request not eligible for this demo alert' });
    }
    const admin = createClient(url, serviceKey);
    const { error: attemptError } = await admin.from('telegram_alert_attempts').insert({ request_id: request.id });
    if (attemptError) return reply(409, { error: 'Alert already attempted or unavailable' });
    const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ chat_id: chatId, text: `A new hospital request is awaiting review in Arogya Relay. Open the app to review it: ${parsedUrl.origin}` }),
    });
    const result = await response.json();
    if (!response.ok || !result.ok) return reply(502, { error: 'Telegram did not accept the alert' });
    return reply(200, { sent: true });
  } catch {
    return reply(500, { error: 'Unable to send alert' });
  }
});
