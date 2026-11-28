// Orgs + members (framework @saaskit/module-org) — orgId rides the PATH on
// member routes, never ?orgId=. Split from handlers/core.ts (#37).

import { fail, ok, json, type Ctx, type Route } from '../../router'
import { newId, newOrgId, isoNow } from '../../db'
import { bodyObject, requireFields, requireOrgAdmin, requirePathOrgMembership, slugify } from '../util'

/** orgMemberSchema wire shape (module-org): joinedAt falls back to the org's
 * createdAt for seed rows that never recorded one. */
export function memberToWire(
  ctx: Ctx,
  orgCreatedAt: string,
  m: { userId: string; role: 'owner' | 'admin' | 'member'; joinedAt?: string },
): Record<string, unknown> {
  const u = ctx.db.users.find((x) => x.id === m.userId)
  return {
    userId: m.userId,
    role: m.role,
    joinedAt: m.joinedAt ?? orgCreatedAt,
    user: u ? { id: u.id, name: u.name, email: u.email, avatarUrl: null } : null,
  }
}

export const coreOrgRoutes: Route[] = [
  // ── Orgs ──
  {
    method: 'GET',
    pattern: '/orgs',
    handler: (ctx) => {
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      const orgs = ctx.db.memberships
        .filter((m) => m.userId === ctx.user!.id)
        .map((m) => {
          const org = ctx.db.orgs.find((o) => o.id === m.orgId)
          return org ? { id: org.id, name: org.name, slug: org.slug, role: m.role, createdAt: org.createdAt } : null
        })
        .filter((o) => o !== null)
      ok(ctx, 200, { orgs })
    },
  },
  {
    method: 'POST',
    pattern: '/orgs',
    handler: (ctx) => {
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['name'])) return
      const name = String(b.name)
      const slug = typeof b.slug === 'string' && b.slug ? b.slug : slugify(name)
      if (ctx.db.orgs.some((o) => o.slug === slug)) {
        fail(ctx, 409, 'org.SLUG_TAKEN', `Slug "${slug}" already in use`)
        return
      }
      const org = { id: newOrgId(), name, slug, createdAt: isoNow(ctx.db.now) }
      ctx.db.orgs.push(org)
      ctx.db.memberships.push({ orgId: org.id, userId: ctx.user.id, role: 'owner', joinedAt: org.createdAt })
      ok(ctx, 201, { org })
    },
  },

  // ── Org members (framework @saaskit/module-org) — orgId is a PATH param on these
  // routes (resolveOrg steals :orgId), so the console calls /orgs/{orgId}/members
  // WITHOUT ?orgId=. TWO gates ride on this path, in this order:
  //  1. the org-guard's membership gate → 403 org.NOT_A_MEMBER when the CALLER
  //     is not a member of :orgId (an unknown orgId has no membership row
  //     either, so it fails closed to the same 403);
  //  2. the module's own row checks → USER_NOT_FOUND/NOT_A_MEMBER → 404,
  //     ALREADY_MEMBER → 409, LAST_OWNER → 400.
  // The 403 and the 404 NOT_A_MEMBER are DIFFERENT facts: the 403 is about the
  // CALLER ("your session is not in this org"), the 404 about the TARGET user
  // ("that user is not in this org"). The console separates them by status.
  //
  // Member mutations also enforce requireOrgAdmin (owner/admin only → 403
  // org.NOT_OWNER for ordinary members) immediately after path membership.
  {
    method: 'GET',
    pattern: '/orgs/:orgId',
    handler: (ctx) => {
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      if (!requirePathOrgMembership(ctx, ctx.params.orgId)) return
      const org = ctx.db.orgs.find((o) => o.id === ctx.params.orgId)
      if (!org) return void fail(ctx, 404, 'org.NOT_FOUND', `Organization not found: ${ctx.params.orgId}`)
      const rows = ctx.db.memberships.filter((m) => m.orgId === org.id)
      const mine = rows.find((m) => m.userId === ctx.user!.id)
      ok(ctx, 200, {
        org: { id: org.id, name: org.name, slug: org.slug, logoUrl: null, createdAt: org.createdAt, updatedAt: org.createdAt },
        memberCount: rows.length,
        myRole: mine?.role ?? null,
      })
    },
  },
  {
    method: 'GET',
    pattern: '/orgs/:orgId/members',
    handler: (ctx) => {
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      if (!requirePathOrgMembership(ctx, ctx.params.orgId)) return
      const org = ctx.db.orgs.find((o) => o.id === ctx.params.orgId)
      if (!org) return void fail(ctx, 404, 'org.NOT_FOUND', `Organization not found: ${ctx.params.orgId}`)
      const page = Math.max(1, Number(ctx.query.get('page') ?? '1') || 1)
      const pageSize = Math.min(100, Math.max(1, Number(ctx.query.get('pageSize') ?? '20') || 1))
      const rows = ctx.db.memberships
        .filter((m) => m.orgId === org.id)
        .sort((a, b) => (b.joinedAt ?? org.createdAt).localeCompare(a.joinedAt ?? org.createdAt))
      const members = rows
        .slice((page - 1) * pageSize, page * pageSize)
        .map((m) => memberToWire(ctx, org.createdAt, m))
      // module-org listMembers wraps ok({members}, {page, pageSize, total}) — meta travels
      json(ctx, 200, { success: true, data: { members }, meta: { page, pageSize, total: rows.length } })
    },
  },
  {
    method: 'POST',
    pattern: '/orgs/:orgId/members',
    handler: (ctx) => {
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      if (!requirePathOrgMembership(ctx, ctx.params.orgId)) return
      if (!requireOrgAdmin(ctx, ctx.params.orgId)) return
      const org = ctx.db.orgs.find((o) => o.id === ctx.params.orgId)
      if (!org) return void fail(ctx, 404, 'org.NOT_FOUND', `Organization not found: ${ctx.params.orgId}`)
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['userId'])) return
      const userId = String(b.userId)
      const role = b.role === undefined ? 'member' : String(b.role)
      if (role !== 'owner' && role !== 'admin' && role !== 'member') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `role must be owner|admin|member, got ${role}`)
        return
      }
      if (!ctx.db.users.some((u) => u.id === userId)) {
        fail(ctx, 404, 'org.USER_NOT_FOUND', `User not found: ${userId}`)
        return
      }
      if (ctx.db.memberships.some((m) => m.orgId === org.id && m.userId === userId)) {
        fail(ctx, 409, 'org.ALREADY_MEMBER', `User ${userId} is already a member of org ${org.id}`)
        return
      }
      const joinedAt = isoNow(ctx.db.now)
      ctx.db.memberships.push({ orgId: org.id, userId, role, joinedAt })
      const member = memberToWire(ctx, org.createdAt, { userId, role, joinedAt })
      ok(ctx, 201, { member })
    },
  },
  {
    method: 'PATCH',
    pattern: '/orgs/:orgId/members/:userId',
    handler: (ctx) => {
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      if (!requirePathOrgMembership(ctx, ctx.params.orgId)) return
      if (!requireOrgAdmin(ctx, ctx.params.orgId)) return
      const org = ctx.db.orgs.find((o) => o.id === ctx.params.orgId)
      if (!org) return void fail(ctx, 404, 'org.NOT_FOUND', `Organization not found: ${ctx.params.orgId}`)
      const b = bodyObject(ctx)
      if (!requireFields(ctx, b, ['role'])) return
      const role = String(b.role)
      if (role !== 'owner' && role !== 'admin' && role !== 'member') {
        fail(ctx, 400, 'core.INVALID_ARGUMENT', `role must be owner|admin|member, got ${role}`)
        return
      }
      const row = ctx.db.memberships.find((m) => m.orgId === org.id && m.userId === ctx.params.userId)
      if (!row) return void fail(ctx, 404, 'org.NOT_A_MEMBER', `User ${ctx.params.userId} is not a member of org ${org.id}`)
      if (row.role === 'owner' && role !== 'owner' && ctx.db.memberships.filter((m) => m.orgId === org.id && m.role === 'owner').length <= 1) {
        fail(ctx, 400, 'org.LAST_OWNER', 'Cannot demote the last owner of an organization')
        return
      }
      row.role = role
      const member = memberToWire(ctx, org.createdAt, row)
      ok(ctx, 200, { member })
    },
  },
  {
    method: 'DELETE',
    pattern: '/orgs/:orgId/members/:userId',
    handler: (ctx) => {
      if (!ctx.user) return void fail(ctx, 401, 'auth.UNAUTHENTICATED', 'Authentication required')
      if (!requirePathOrgMembership(ctx, ctx.params.orgId)) return
      if (!requireOrgAdmin(ctx, ctx.params.orgId)) return
      const org = ctx.db.orgs.find((o) => o.id === ctx.params.orgId)
      if (!org) return void fail(ctx, 404, 'org.NOT_FOUND', `Organization not found: ${ctx.params.orgId}`)
      const row = ctx.db.memberships.find((m) => m.orgId === org.id && m.userId === ctx.params.userId)
      if (!row) return void fail(ctx, 404, 'org.NOT_A_MEMBER', `User ${ctx.params.userId} is not a member of org ${org.id}`)
      if (row.role === 'owner' && ctx.db.memberships.filter((m) => m.orgId === org.id && m.role === 'owner').length <= 1) {
        fail(ctx, 400, 'org.LAST_OWNER', 'Cannot remove the last owner of an organization')
        return
      }
      ctx.db.memberships = ctx.db.memberships.filter((m) => !(m.orgId === org.id && m.userId === ctx.params.userId))
      ok(ctx, 200, { removed: true })
    },
  },
]
