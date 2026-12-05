import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

function buildFallback(caseRecord: any, observations: any[]): string {
  const note = String(caseRecord.case_note || '').trim();
  const witnessLines = observations.map((observation) => {
    const response =
      observation.status === 'species_match'
        ? `possible reference selected: ${observation.selected_species || 'selection not recorded'}`
        : observation.status === 'not_sure'
          ? 'not sure'
          : 'none of these';
    const visible = String(observation.observation_note || '').trim();
    return `${observation.witness_label}: ${response}${visible ? `; visible features noted: ${visible}` : ''}`;
  });

  return [
    `Snakebite handover — ${caseRecord.case_code}, ${caseRecord.village_or_landmark}, ${caseRecord.district} district.`,
    `Case information entered: ${note || 'No short case note was entered.'}`,
    observations.length
      ? `Witness observations (${observations.length}/5): ${witnessLines.join(' | ')}. Disagreements and uncertainty are retained; these are unverified witness reports, not identification.`
      : 'Witness observations: None submitted. Missing: independent witness observations.',
    'Reference photo: No status is inferred here; photo or witness information remains separate from the emergency request.',
    'This non-AI summary is not a diagnosis and gives no treatment, severity, or hospital-routing recommendation.',
  ].join(' ');
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization');
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'Missing Authorization header' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';

    const userClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: userErr } = await userClient.auth.getUser();
    if (userErr || !userData?.user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', userData.user.id)
      .single();

    if (!profile || !['asha', 'hospital_staff', 'snake_reviewer'].includes(profile.role)) {
      return new Response(JSON.stringify({ error: 'Not authorized for handover summaries' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { caseId } = await req.json();
    if (!caseId) {
      return new Response(JSON.stringify({ error: 'caseId is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    // Check the caller's case access with RLS before using the service role for
    // witness data and persistence. A role alone must not grant access to any case.
    const { data: caseRecord, error: caseErr } = await userClient
      .from('cases')
      .select('*')
      .eq('id', caseId)
      .eq('case_type', 'snakebite')
      .single();
    if (caseErr || !caseRecord) {
      return new Response(JSON.stringify({ error: 'Snakebite case not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: observations = [] } = await adminClient
      .from('snake_witness_observations')
      .select('*')
      .eq('case_id', caseId)
      .order('created_at', { ascending: true });

    const fallback = buildFallback(caseRecord, observations);
    let summary = fallback;
    let mode: 'ai' | 'fallback' = 'fallback';

    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    const geminiModel = Deno.env.get('GEMINI_MODEL') || 'gemini-2.0-flash';

    if (geminiKey) {
      const prompt = [
        'Create a concise snakebite handover summary using ONLY the structured case facts below.',
        'Do not diagnose, infer symptoms, severity, urgency, treatment, medication, antivenom dose, or hospital eligibility.',
        'Retain witness disagreements and missing information.',
        'Label witness selections as unverified observations, not confirmed identification.',
        'Output 4 short labeled lines or concise paragraphs.',
        'No confidence percentages or invented facts.',
        '',
        `Case code: ${caseRecord.case_code}`,
        `Village or landmark: ${caseRecord.village_or_landmark}`,
        `District: ${caseRecord.district}`,
        `Case note entered: ${caseRecord.case_note || 'Missing — not entered'}`,
        `Witness count: ${observations.length}`,
        `Witness observations: ${JSON.stringify(observations.map((item) => ({
          witness_label: item.witness_label,
          response: item.status === 'species_match'
            ? `possible reference selected: ${item.selected_species || 'missing'}`
            : item.status === 'not_sure' ? 'not sure' : 'none of these',
          visible_features: item.observation_note || '',
        })))} `,
      ].join('\n');

      try {
        const geminiResp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${encodeURIComponent(geminiKey)}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              contents: [{ parts: [{ text: prompt }] }],
              generationConfig: { temperature: 0.1, maxOutputTokens: 220 },
            }),
          }
        );

        if (geminiResp.ok) {
          const geminiJson = await geminiResp.json();
          const aiText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
          if (aiText) {
            summary = aiText;
            mode = 'ai';
          }
        }
      } catch {
        // Keep the deterministic fallback below.
      }
    }

    const nowIso = new Date().toISOString();
    const { data: updated, error: updateErr } = await adminClient
      .from('cases')
      .update({
        handover_summary: summary,
        handover_mode: mode,
        handover_generated_at: nowIso,
      })
      .eq('id', caseId)
      .select('*')
      .single();

    if (updateErr || !updated) {
      return new Response(JSON.stringify({ error: updateErr?.message || 'Could not save handover' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ case: updated, mode }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : 'Unexpected error' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
