-- Authentication support, self-membership visibility, and the curated public QR lookup.

BEGIN;

SET search_path TO app, public;

-- Lets the login flow read a user's memberships before a tenant has been selected.
CREATE OR REPLACE FUNCTION app.current_user_id()
RETURNS uuid LANGUAGE sql STABLE AS $$
  SELECT NULLIF(current_setting('app.user_id', true), '')::uuid
$$;

CREATE POLICY tenant_memberships_self ON tenant_memberships
  FOR SELECT USING (user_id = app.current_user_id());

-- Hashed refresh tokens; raw refresh tokens are returned to the client only once.
CREATE TABLE auth_refresh_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tenant_id uuid NOT NULL REFERENCES tenants(id),
  user_id uuid NOT NULL REFERENCES users(id),
  token_hash text NOT NULL UNIQUE,
  expires_at timestamptz NOT NULL,
  revoked_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (tenant_id, user_id) REFERENCES tenant_memberships(tenant_id, user_id)
);
CREATE INDEX auth_refresh_tokens_user_idx ON auth_refresh_tokens(tenant_id, user_id);

ALTER TABLE auth_refresh_tokens ENABLE ROW LEVEL SECURITY;
ALTER TABLE auth_refresh_tokens FORCE ROW LEVEL SECURITY;
CREATE POLICY tenant_isolation ON auth_refresh_tokens
  USING (tenant_id = app.current_tenant_id())
  WITH CHECK (tenant_id = app.current_tenant_id());

-- Views must evaluate RLS as the invoking user, not as the migration owner.
ALTER VIEW app.inventory_on_hand SET (security_invoker = true);
ALTER VIEW app.daily_sales_summary SET (security_invoker = true);
ALTER VIEW app.daily_expense_summary SET (security_invoker = true);
ALTER VIEW app.daily_waste_summary SET (security_invoker = true);
ALTER VIEW app.daily_product_margin_summary SET (security_invoker = true);
ALTER VIEW app.daily_business_summary SET (security_invoker = true);

-- Public traceability lookup. SECURITY DEFINER + pinned search_path + curated output:
-- no raw tokens, ingredients, costs, addresses or internal IDs are exposed.
CREATE OR REPLACE FUNCTION app.public_batch_by_token(p_token_hash text)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, app, public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  SELECT jsonb_build_object(
    'tenantName', t.name,
    'productName', p.name,
    'batchCode', pb.batch_code,
    'producedAt', pb.produced_at,
    'expiresAt', pb.expires_at,
    'batchStatus', pb.status,
    'verifiedCertifications', coalesce(
      (
        SELECT jsonb_agg(jsonb_build_object(
          'certificationName', sc.certification_name,
          'issuer', sc.issuer,
          'verifiedAt', sc.verified_at
        ) ORDER BY sc.certification_name)
        FROM batch_ingredients bi
        JOIN ingredient_lots il
          ON il.tenant_id = bi.tenant_id AND il.id = bi.ingredient_lot_id
        JOIN supplier_certifications sc
          ON sc.tenant_id = il.tenant_id AND sc.supplier_id = il.supplier_id
        WHERE bi.tenant_id = pb.tenant_id
          AND bi.batch_id = pb.id
          AND sc.verification_status = 'verified'
      ),
      '[]'::jsonb
    )
  )
  INTO v_result
  FROM product_qr_tokens q
  JOIN product_batches pb ON pb.tenant_id = q.tenant_id AND pb.id = q.batch_id
  JOIN products p ON p.tenant_id = pb.tenant_id AND p.id = pb.product_id
  JOIN tenants t ON t.id = pb.tenant_id
  WHERE q.token_hash = p_token_hash
    AND q.is_active
    AND q.revoked_at IS NULL
    AND pb.status = 'released';

  RETURN v_result;
END;
$$;

REVOKE ALL ON FUNCTION app.public_batch_by_token(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION app.public_batch_by_token(text) TO PUBLIC;

COMMIT;
