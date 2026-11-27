import { asyncHandler, created, ok } from '../common/http';
import * as service from '../modules/auth/auth.service';

export const register = asyncHandler(async (req, res) => {
  created(
    res,
    await service.register(req.validated.body as Parameters<typeof service.register>[0]),
  );
});

export const login = asyncHandler(async (req, res) => {
  ok(res, await service.login(req.validated.body as Parameters<typeof service.login>[0]));
});

export const refresh = asyncHandler(async (req, res) => {
  const { refreshToken } = req.validated.body as { refreshToken: string };
  ok(res, await service.refresh(refreshToken));
});

export const me = asyncHandler(async (req, res) => {
  ok(res, await service.me(req.user!.id, req.user!.tenantId));
});

export const switchTenant = asyncHandler(async (req, res) => {
  const { tenantId } = req.validated.body as { tenantId: string };
  ok(res, await service.switchTenant(req.user!.id, tenantId));
});

export const logout = asyncHandler(async (req, res) => {
  const refreshToken = req.body?.refreshToken as string | undefined;
  ok(res, await service.logout(refreshToken, req.user!.id, req.user!.tenantId));
});
