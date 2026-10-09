// Announcements seeds — platform board rows: pinned activity, plain notice,
// scheduled row invisible until its window. Split from seed.ts (#37).

import type { SeedCtx } from './ctx'

export function seedAnnouncements(ctx: SeedCtx): void {
  const { db, t, iso } = ctx
  // ── Announcements board (platform-level; the public GET serves live rows
  //    pinned-first). Three seeds exercise the surface branches: a pinned
  //    activity with a CTA, a plain announcement, and a SCHEDULED row that
  //    stays invisible on the public board until its window opens. ──
  db.announcements.push(
    {
      id: 'ann_launchpromo000000000',
      kind: 'activity',
      pinned: true,
      titleZh: '新用户礼遇：首充等额赠送（上限 ¥50）',
      bodyZh: '首次充值等额加送（90 天有效），可用于任意 GPU 计费；邀请好友首充，双方各得 ¥20。',
      titleEn: 'First top-up matched up to ¥50',
      bodyEn: 'Your first top-up earns equal grant credit (valid 90 days) — spendable on any GPU meter. Refer a friend: ¥20 each.',
      actionUrl: '/billing?topup=19.00',
      startsAt: iso(t - 7 * 864e5),
      endsAt: null,
      createdBy: 'usr_test000000000000000000',
      createdAt: iso(t - 2 * 864e5),
      updatedAt: iso(t - 2 * 864e5),
    },
    {
      id: 'ann_maintenance00000000',
      kind: 'announcement',
      pinned: false,
      titleZh: '例行维护完成：推理网关延迟优化已上线',
      bodyZh: '上周六的网关升级已完成，冷启动 P50 从 8.2s 降至 5.1s。',
      titleEn: null,
      bodyEn: null,
      actionUrl: null,
      startsAt: null,
      endsAt: null,
      createdBy: 'usr_test000000000000000000',
      createdAt: iso(t - 864e5),
      updatedAt: iso(t - 864e5),
    },
    {
      id: 'ann_scheduled000000000',
      kind: 'announcement',
      pinned: false,
      titleZh: '计划维护：下周六 02:00–04:00 存储升级',
      bodyZh: '对象存储集群滚动升级，期间上传可能短暂失败。',
      titleEn: null,
      bodyEn: null,
      actionUrl: null,
      // Window opens in a week — invisible on the public board until then.
      startsAt: iso(t + 7 * 864e5),
      endsAt: iso(t + 7 * 864e5 + 3 * 3600e3),
      createdBy: 'usr_test000000000000000000',
      createdAt: iso(t - 3600e3),
      updatedAt: iso(t - 3600e3),
    },
  )
}
