import { S3Client, PutObjectCommand } from 'npm:@aws-sdk/client-s3';
import { createClient } from 'npm:@supabase/supabase-js@2';

Deno.serve(async (req: Request): Promise<Response> => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, apikey, x-client-info'
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get('Authorization') || '';
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';

    const authClient = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: authHeader ? { Authorization: authHeader } : {} }
    });
    const adminClient = createClient(supabaseUrl, supabaseServiceKey || supabaseAnonKey);

    const body = await req.json();
    const { filename, contentType, base64Data, folder } = body;

    if (!filename || !base64Data) {
      return new Response(JSON.stringify({ error: 'Missing filename or base64Data' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const isAvatarUpload = folder === 'avatars' || folder === 'profile';
    const isCustomArtworkUpload =
      folder === 'custom-artwork' || folder === 'custom-requests' || folder === 'custom-proofs';

    const { data: userData } = await authClient.auth.getUser();
    const userId = userData?.user?.id || null;

    // Catalog asset uploads require active admin role
    if (!isAvatarUpload && !isCustomArtworkUpload) {
      if (!userId) {
        return new Response(JSON.stringify({ error: 'Unauthorized: Authentication required' }), {
          status: 401,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const { data: adminRecord } = await adminClient
        .from('admin_users')
        .select('role, is_active')
        .eq('user_id', userId)
        .eq('is_active', true)
        .maybeSingle();

      if (!adminRecord || adminRecord.role !== 'admin') {
        return new Response(JSON.stringify({ error: 'Forbidden: Admin privilege required' }), {
          status: 403,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
    }

    const r2Endpoint = Deno.env.get('R2_ENDPOINT');
    const r2Bucket = Deno.env.get('R2_BUCKET_NAME');
    const r2AccessKey = Deno.env.get('R2_ACCESS_KEY_ID');
    const r2SecretKey = Deno.env.get('R2_SECRET_ACCESS_KEY');

    if (!r2Endpoint || !r2Bucket || !r2AccessKey || !r2SecretKey) {
      return new Response(JSON.stringify({ error: 'R2 storage credentials not configured on backend' }), {
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      });
    }

    const s3 = new S3Client({
      region: 'auto',
      endpoint: r2Endpoint,
      credentials: {
        accessKeyId: r2AccessKey,
        secretAccessKey: r2SecretKey
      }
    });

    const cleanFolder = (folder || 'products').replace(/^\/+|\/+$/g, '');
    const ext = filename.split('.').pop()?.toLowerCase() || 'jpg';
    const cleanFilename = isAvatarUpload
      ? `user-${userId || 'anon'}-${Date.now()}.${ext}`
      : `${Date.now()}-${filename.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const objectKey = `${cleanFolder}/${cleanFilename}`;

    const binaryData = Uint8Array.from(atob(base64Data), (c) => c.charCodeAt(0));

    await s3.send(
      new PutObjectCommand({
        Bucket: r2Bucket,
        Key: objectKey,
        Body: binaryData,
        ContentType: contentType || 'image/jpeg'
      })
    );

    const publicBase = (
      Deno.env.get('R2_PUBLIC_BASE_URL') || 'https://pub-7f200224eefe4b0b9b167a01c3d7dabe.r2.dev'
    ).replace(/\/+$/, '');
    const publicUrl = `${publicBase}/${objectKey}`;

    return new Response(
      JSON.stringify({
        success: true,
        url: publicUrl,
        key: objectKey
      }),
      {
        status: 200,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' }
      }
    );
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || 'Upload failed' }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
