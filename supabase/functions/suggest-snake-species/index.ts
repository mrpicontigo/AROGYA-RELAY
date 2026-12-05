// Supabase Edge Function: suggest-snake-species
// Server-side ONLY vision suggestion for the snake reviewer.
// Keeps AI keys strictly server-side, never invents confidence percentages,
// labels suggestions as unverified, and falls back to clearly labelled simulated mode
// if no GEMINI_API_KEY is configured.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const SIMULATED_SPECIES_FALLBACK = [
  'Spectacled Cobra (Naja naja)',
  'Common Krait (Bungarus caeruleus)',
  "Russell's Viper (Daboia russelii)",
  'Unable to identify',
];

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

    // Verify caller has snake_reviewer role
    const { data: profile } = await adminClient
      .from('profiles')
      .select('role')
      .eq('id', userData.user.id)
      .single();

    if (!profile || profile.role !== 'snake_reviewer') {
      return new Response(JSON.stringify({ error: 'Only snake reviewers may request AI suggestions' }), {
        status: 403,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { reviewId } = await req.json();
    if (!reviewId) {
      return new Response(JSON.stringify({ error: 'reviewId is required' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { data: review, error: reviewErr } = await adminClient
      .from('snake_photo_reviews')
      .select('*')
      .eq('id', reviewId)
      .single();

    if (reviewErr || !review) {
      return new Response(JSON.stringify({ error: 'Review record not found' }), {
        status: 404,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const geminiKey = Deno.env.get('GEMINI_API_KEY');
    const geminiModel = Deno.env.get('GEMINI_MODEL') || 'gemini-2.0-flash';

    let suggestion = 'Unable to identify';
    let aiStatus: 'suggested' | 'unable_to_identify' | 'simulated' = 'simulated';
    let isSimulated = true;

    if (geminiKey) {
      // Download private image using service role
      const { data: blob, error: dlErr } = await adminClient.storage
        .from('snake-photos')
        .download(review.storage_path);

      if (dlErr || !blob) {
        return new Response(JSON.stringify({ error: 'Could not load snake photo from private storage' }), {
          status: 500,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const arrayBuffer = await blob.arrayBuffer();
      const bytes = new Uint8Array(arrayBuffer);
      let binary = '';
      for (let offset = 0; offset < bytes.length; offset += 32768) {
        binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
      }
      const base64 = btoa(binary);
      const mimeType = blob.type || 'image/jpeg';

      const prompt = [
        'You are assisting a trained snake identification reviewer in rural India.',
        'Examine the image and suggest ONLY a possible snake species name (common + scientific name if recognizable), or respond with exactly "Unable to identify" if blurry, partial, unclear, or not a snake.',
        'Do NOT include any confidence percentage, probability, medical advice, bite severity, or treatment guidance.',
        'Return a single short line (maximum 12 words).',
      ].join(' ');

      const geminiResp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${geminiModel}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  { inline_data: { mime_type: mimeType, data: base64 } },
                ],
              },
            ],
            generationConfig: { temperature: 0.2, maxOutputTokens: 64 },
          }),
        }
      );

      if (!geminiResp.ok) {
        return new Response(JSON.stringify({ error: 'Vision service failed. Try again or review manually.' }), {
          status: 502,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }

      const geminiJson = await geminiResp.json();
      const rawText = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || 'Unable to identify';
      suggestion = rawText.replace(/\b\d{1,3}%\b/g, '').trim() || 'Unable to identify';
      isSimulated = false;
      aiStatus = suggestion.toLowerCase().includes('unable to identify') ? 'unable_to_identify' : 'suggested';
    } else {
      // No AI API key configured: clearly labelled simulated suggestion
      const idx = review.storage_path.length % SIMULATED_SPECIES_FALLBACK.length;
      suggestion = SIMULATED_SPECIES_FALLBACK[idx];
      isSimulated = true;
      aiStatus = 'simulated';
    }

    const { data: updated, error: updErr } = await adminClient
      .from('snake_photo_reviews')
      .update({
        ai_suggestion: suggestion,
        ai_status: aiStatus,
        ai_is_simulated: isSimulated,
        ai_is_unverified: true,
        ai_suggested_at: new Date().toISOString(),
      })
      .eq('id', reviewId)
      .select('*')
      .single();

    if (updErr) {
      return new Response(JSON.stringify({ error: updErr.message }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    return new Response(JSON.stringify({ review: updated }), {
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
