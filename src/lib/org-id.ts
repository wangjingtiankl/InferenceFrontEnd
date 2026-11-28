const ORG_ID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

export function isOrgId(v: unknown): v is string {
  return typeof v === 'string' && ORG_ID_SHAPE.test(v)
}
