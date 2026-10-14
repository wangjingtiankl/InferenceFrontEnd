// 用例目录（#proof）— 左目录右详情的自动轮替（替代六张同构卡）：
// 自动切换、悬停暂停、鼠标点击即停、可点击，reduced-motion 只留点击。从 Landing.tsx 拆出（#37）。

import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { PublicLink } from '@/components/PublicLink'
import { USE_CASES } from './content'
import { cardCls, CALC_ENTRY_STATE, onCalcEntryClick } from './shared'

// 用例目录（#proof）自动轮替周期 — 进度线动画 .landing-uc-progress（index.css）与此同周期。
// 9s：详情卡最长一条配方句 176 个汉字，中文默读约 5–7 字/秒，读完要 25–35s，9s 是
// 「读不完但能抓住主张」的折中（此前 5s 连主张都抓不住）。完全读完需要手动点击切换。
export const UC_ROTATE_MS = 9000

// 用例目录 — 左目录右详情的轮替形态（替代六张同构卡）：目录项 = 行业标签（uc*Tag）+
// serif 任务名（uc*Title），详情卡 = 标签/任务名/一句配方（uc*Desc）/「示例输入 → 示例
// 输出」（uc*In/uc*Out）/mono 产物行（uc*Foot）+ 月档起价行。编号收敛到节号一处：
// 目录项序号与卡内大图号水印均已删除（选中态由 tab 的 aria-selected/进度线表达）。
// 自动轮替：悬停/聚焦暂停、滚出视口停摆、鼠标点击即切并停掉本轮挂载的自动轮替（进度线同停）；
// prefers-reduced-motion 停用自动轮换与进度线，只留点击。ARIA tabs：roving tabindex + 方向键/Home/End 换项。
export function UseCaseDirectory() {
  const { t } = useTranslation()
  const [active, setActive] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [focused, setFocused] = useState(false)
  const [inView, setInView] = useState(false)
  // 鼠标点击过任一目录项即置位：本轮挂载内不再自动轮替（悬停/聚焦/离屏之外的持久暂停）
  const [userPaused, setUserPaused] = useState(false)
  const [prefersReduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const tablistRef = useRef<HTMLDivElement | null>(null)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  // 滚出视口即停摆 — 轮替只在用户看着的时候走
  useEffect(() => {
    const el = rootRef.current
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true)
      return
    }
    const io = new IntersectionObserver((entries) => setInView(entries.some((e) => e.isIntersecting)), { threshold: 0.25 })
    io.observe(el)
    return () => io.disconnect()
  }, [])

  // 激活项变化时把横滑目录滚回中间（窄屏胶囊行；lg+ 竖排无横向溢出，守卫短路）
  useEffect(() => {
    const box = tablistRef.current
    const el = tabRefs.current[active]
    if (!box || !el || box.scrollWidth <= box.clientWidth) return
    const target = el.offsetLeft - (box.clientWidth - el.offsetWidth) / 2
    box.scrollTo({ left: Math.max(target, 0), behavior: prefersReduced ? 'auto' : 'smooth' })
  }, [active, prefersReduced])

  const timerPaused = hovered || focused || !inView || userPaused

  // 自动轮替 — 计时器挂在 active 上：鼠标点击会置位 userPaused，此后本轮挂载不再重新计时
  useEffect(() => {
    if (prefersReduced || timerPaused) return
    const id = window.setTimeout(() => setActive((a) => (a + 1) % USE_CASES.length), UC_ROTATE_MS)
    return () => window.clearTimeout(id)
  }, [active, timerPaused, prefersReduced])

  const onTablistKeyDown = (e: React.KeyboardEvent) => {
    const max = USE_CASES.length - 1
    let next: number | null = null
    if (e.key === 'ArrowDown' || e.key === 'ArrowRight') next = active === max ? 0 : active + 1
    else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') next = active === 0 ? max : active - 1
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = max
    if (next === null) return
    e.preventDefault()
    setActive(next)
    tabRefs.current[next]?.focus()
  }

  const uc = USE_CASES[active]!

  return (
    <div
      ref={rootRef}
      className="mt-10 lg:grid lg:grid-cols-[280px_minmax(0,1fr)] lg:gap-8"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
    >
      {/* 目录 — 窄屏横滑胶囊行（两侧出血，与 compare 的滑动暗示同语言），lg+ 竖排图纸目录 */}
      <div
        ref={tablistRef}
        role="tablist"
        aria-label={String(t('landing.proof.eyebrow'))}
        onKeyDown={onTablistKeyDown}
        className="relative -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 lg:mx-0 lg:flex-col lg:gap-0 lg:overflow-visible lg:border-t lg:border-enterprise-border lg:px-0 lg:pb-0"
      >
        {USE_CASES.map((item, i) => {
          const selected = i === active
          return (
            <button
              key={item.titleKey}
              ref={(el) => {
                tabRefs.current[i] = el
              }}
              type="button"
              role="tab"
              id={`proof-tab-${i}`}
              aria-selected={selected}
              aria-controls="proof-panel"
              tabIndex={selected ? 0 : -1}
              onClick={(e) => {
                setActive(i)
                // 鼠标点击（detail>0）：置位 userPaused，本轮挂载内自动轮替与进度线一并停住，
                // 并 blur 掉焦点（不留点击产生的 focus ring）；键盘激活（detail===0）不暂停、保留焦点
                if (e.detail > 0) {
                  setUserPaused(true)
                  e.currentTarget.blur()
                }
              }}
              className={
                'group relative shrink-0 whitespace-nowrap rounded-pill border px-3.5 py-2 font-mono text-xs leading-5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo ' +
                'lg:w-full lg:whitespace-normal lg:rounded-none lg:border-0 lg:border-b lg:py-3.5 lg:pl-5 lg:pr-4 lg:text-left ' +
                (selected
                  ? 'border-enterprise-indigo bg-enterprise-surface text-enterprise-indigo lg:border-enterprise-border lg:bg-transparent lg:text-enterprise-text'
                  : 'border-enterprise-border text-enterprise-muted hover:border-enterprise-dim hover:text-enterprise-text')
              }
            >
              <span>{t(`landing.proof.${item.tagKey}`)}</span>
              <span
                className={`hidden font-serif text-base leading-snug tracking-tight lg:mt-1.5 lg:block ${selected ? 'text-enterprise-text' : 'text-enterprise-muted group-hover:text-enterprise-text'}`}
              >
                {t(`landing.proof.${item.titleKey}`)}
              </span>
              {/* 激活项的轮替进度线 — key=active 重挂重启；悬停/聚焦/离屏/点击后与计时器同停 */}
              {selected && !prefersReduced ? (
                <span
                  key={active}
                  aria-hidden="true"
                  className={`landing-uc-progress absolute bottom-0 left-0 hidden h-0.5 w-full bg-enterprise-indigo lg:block ${timerPaused ? '[animation-play-state:paused]' : ''}`}
                />
              ) : null}
            </button>
          )
        })}
      </div>

      {/* 详情卡 — 当前项 场景名/配方/「示例输入 → 示例输出」/产物/月档起价 */}
      <div
        id="proof-panel"
        role="tabpanel"
        aria-labelledby={`proof-tab-${active}`}
        className={cardCls + ' mt-4 flex min-h-[300px] flex-col overflow-hidden p-6 sm:min-h-[320px] sm:p-8 lg:mt-0'}
      >
        <div key={active} className="landing-fade-in flex flex-1 flex-col">
          <p className="font-mono text-[10px] uppercase tracking-widest text-enterprise-subtle">{t(`landing.proof.${uc.tagKey}`)}</p>
          <h3 className="mt-3 font-serif font-medium text-2xl leading-tight tracking-tight text-enterprise-text sm:text-3xl">{t(`landing.proof.${uc.titleKey}`)}</h3>
          <p className="mt-4 max-w-[58ch] text-sm leading-6 text-enterprise-muted sm:text-base sm:leading-7">{t(`landing.proof.${uc.descKey}`)}</p>
          {/* 示例输入 → 示例输出 — 两行同框，只演示行为口径（不带指标），输入行以底边线分隔 */}
          <div className="mt-5 overflow-hidden rounded-control border border-enterprise-border bg-enterprise-bg">
            <div className="border-b border-enterprise-border px-4 py-2.5">
              <p className="font-mono text-[10px] uppercase tracking-widest text-enterprise-subtle">{t('landing.proof.ioIn')}</p>
              <p className="mt-1 text-sm leading-6 text-enterprise-muted">{t(`landing.proof.${uc.inKey}`)}</p>
            </div>
            <div className="px-4 py-2.5">
              <p className="font-mono text-[10px] uppercase tracking-widest text-enterprise-subtle">{t('landing.proof.ioOut')}</p>
              <p className="mt-1 text-sm leading-6 text-enterprise-text">{t(`landing.proof.${uc.outKey}`)}</p>
            </div>
          </div>
          <p className="mt-auto border-t border-enterprise-border pt-3 font-mono text-xs text-enterprise-indigo">{t(`landing.proof.${uc.footKey}`)}</p>
          {/* 价格只挂在首屏与 pricing 段（同一主张全页两处上限）——这里只留计算器入口，不再复述起价 */}
          <p className="mt-2 font-mono text-xs text-enterprise-subtle">
            <PublicLink
              to="/calculator"
              state={CALC_ENTRY_STATE}
              onClick={onCalcEntryClick('calculator_click_uses')}
              className="text-enterprise-indigo underline decoration-enterprise-dim underline-offset-4 hover:text-enterprise-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-enterprise-indigo"
            >
              {t('landing.proof.priceFromLink')} →
            </PublicLink>
          </p>
        </div>
      </div>
    </div>
  )
}

