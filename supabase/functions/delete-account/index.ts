const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
};

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' },
});

Deno.serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (request.method !== 'POST') return json({ error: 'Method not allowed.' }, 405);

  const authorization = request.headers.get('Authorization');
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!authorization || !supabaseUrl || !anonKey || !serviceRoleKey) {
    return json({ error: 'Account deletion is not configured.' }, 503);
  }

  const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { Authorization: authorization, apikey: anonKey },
  });
  if (!authResponse.ok) return json({ error: 'Sign in again before deleting your account.' }, 401);
  const currentUser = await authResponse.json().catch(() => null);
  if (!currentUser?.id) return json({ error: 'Could not verify your account.' }, 401);

  const adminHeaders = { apikey: serviceRoleKey, Authorization: `Bearer ${serviceRoleKey}` };
  const ownedServersResponse = await fetch(
    `${supabaseUrl}/rest/v1/hangs?owner_id=eq.${encodeURIComponent(currentUser.id)}&select=id,name`,
    { headers: adminHeaders },
  );
  if (!ownedServersResponse.ok) return json({ error: 'Could not check server ownership. Please try again.' }, 502);
  const ownedServers = await ownedServersResponse.json().catch(() => []);
  if (ownedServers.length) {
    const names = ownedServers.map((server: { name?: string }) => server.name || 'Unnamed server').join(', ');
    return json({ error: `Transfer ownership or delete your servers before deleting this account: ${names}` }, 409);
  }

  const profileResponse = await fetch(
    `${supabaseUrl}/rest/v1/profiles?id=eq.${encodeURIComponent(currentUser.id)}&select=role`,
    { headers: adminHeaders },
  );
  if (!profileResponse.ok) return json({ error: 'Could not verify account permissions. Please try again.' }, 502);
  const profiles = await profileResponse.json().catch(() => []);
  if (String(profiles[0]?.role || '').trim().toLowerCase() === 'owner') {
    const otherOwnerResponse = await fetch(
      `${supabaseUrl}/rest/v1/profiles?role=eq.Owner&id=neq.${encodeURIComponent(currentUser.id)}&select=id&limit=1`,
      { headers: adminHeaders },
    );
    if (!otherOwnerResponse.ok) return json({ error: 'Could not verify website ownership. Please try again.' }, 502);
    const otherOwners = await otherOwnerResponse.json().catch(() => []);
    if (!otherOwners.length) return json({ error: 'Assign another website Owner before deleting the last Owner account.' }, 409);
  }

  const deletionResponse = await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(currentUser.id)}`, {
    method: 'DELETE',
    headers: adminHeaders,
  });
  if (!deletionResponse.ok) {
    const details = await deletionResponse.json().catch(() => null);
    console.error('Auth user deletion failed:', deletionResponse.status, details?.message || '');
    return json({ error: 'The account could not be deleted. Please try again or contact support.' }, 502);
  }

  return json({ success: true });
});
