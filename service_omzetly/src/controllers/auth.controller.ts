import { asyncHandler, ok } from '../common/http';
import * as service from '../modules/auth/auth.service';

export const register = asyncHandler(async (req, res) => {
  res.status(201).json({
    success: true,
    data: await service.register(req.validated.body as Parameters<typeof service.register>[0]),
  });
});

export const login = asyncHandler(async (req, res) => {
  const result: any = await service.login(
    req.validated.body as Parameters<typeof service.login>[0],
    { ip: req.ip, userAgent: req.headers['user-agent'] },
  );
  // Set session cookie - tokens are at top level due to spread in service return
  res.cookie('omzetly_session', JSON.stringify({
    accessToken: result.accessToken,
    refreshToken: result.refreshToken,
    expiresIn: result.expiresIn,
    user: result.user,
    tenants: result.tenants,
  }), {
    httpOnly: false,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
  });
  ok(res, {
    success: true,
    data: {
      ...result.user,
      accessToken: result.accessToken,
      refreshToken: result.refreshToken,
      expiresIn: result.expiresIn,
      tenants: result.tenants,
    },
  });
});

export const refresh = asyncHandler(async (req, res) => {
  const { refreshToken } = req.validated.body as { refreshToken: string };
  const newTokens: any = await service.refresh(refreshToken);
  // Set session cookie
  res.cookie('omzetly_session', JSON.stringify({
    accessToken: newTokens.accessToken,
    refreshToken: newTokens.refreshToken,
    expiresIn: newTokens.expiresIn,
    user: newTokens.user,
    tenants: newTokens.tenants,
  }), {
    httpOnly: false,
    sameSite: 'lax',
    path: '/',
    secure: process.env.NODE_ENV === 'production',
  });
  ok(res, {
    success: true,
    data: newTokens.user,
  });
});

export const me = asyncHandler(async (req, res) => {
  ok(res, await service.me(req.user!.id, req.user!.tenantId));
});

export const switchTenant = asyncHandler(async (req, res) => {
  const { tenantId } = req.validated.body as { tenantId: string };
  ok(res, await service.switchTenant(req.user!.id, tenantId));
});

async function verifySupabaseRecoveryToken(accessToken: string): Promise<{ email: string } | null> {
  const supabaseUrl = process.env.SUPABASE_URL;
  const anonKey = process.env.SUPABASE_ANON_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!supabaseUrl || !anonKey) return null;
  const resp = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { Authorization: `Bearer ${accessToken}`, apikey: anonKey },
  });
  if (!resp.ok) return null;
  const data = (await resp.json().catch(() => null)) as { email?: string } | null;
  if (!data?.email) return null;
  return { email: data.email.toLowerCase() };
}

export const resetPassword = asyncHandler(async (req, res) => {
  const body = req.validated.body as { email: string; password: string; supabaseAccessToken?: string };
  if (body.supabaseAccessToken) {
    const sbUser = await verifySupabaseRecoveryToken(body.supabaseAccessToken);
    if (!sbUser || sbUser.email !== body.email.trim().toLowerCase()) {
      return res.status(401).json({
        error: { message: 'Sesi reset password tidak valid atau sudah kedaluwarsa. Ulangi proses lupa password.' },
      });
    }
  }
  const result = await service.resetPassword({ email: body.email, password: body.password });
  ok(res, result);
});

export const logout = asyncHandler(async (req, res) => {
  res.clearCookie('omzetly_session', { path: '/' });
  res.redirect(302, '/');
});