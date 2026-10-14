/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        border: 'var(--border)',
        input: 'var(--input)',
        ring: 'var(--ring)',
        background: 'var(--background)',
        foreground: 'var(--foreground)',
        primary: { DEFAULT: 'var(--primary)', foreground: 'var(--primary-foreground)' },
        secondary: { DEFAULT: 'var(--secondary)', foreground: 'var(--secondary-foreground)' },
        destructive: { DEFAULT: 'var(--destructive)', foreground: 'var(--destructive-foreground)' },
        muted: { DEFAULT: 'var(--muted)', foreground: 'var(--muted-foreground)' },
        accent: { DEFAULT: 'var(--accent)', foreground: 'var(--accent-foreground)' },
        card: { DEFAULT: 'var(--card)', foreground: 'var(--card-foreground)' },
        // 02 semantic Paper×Clay×Sage — derived from existing CSS vars (additive)
        ink: 'var(--ink)',
        'ink-muted': 'var(--ink-muted)',
        'ink-subtle': 'var(--ink-subtle)',
        line: 'var(--line)',
        'line-strong': 'var(--line-strong)',
        surface: 'var(--surface)',
        'surface-sunken': 'var(--surface-sunken)',
        clay: 'var(--clay)',
        sage: 'var(--sage)',
        // 01 Paper Blueprint — additive hairline grid on white (var(--...) only)
        goat: 'var(--goat)',
        venom: 'var(--venom)',
        'surface-blueprint': 'var(--surface-blueprint)',
        'surface-terminal': 'var(--surface-terminal)',
        'border-blueprint': 'var(--border-blueprint)',
        // Enterprise Black — Landing philosophy (hardcode mirror via vars)
        'enterprise-bg': 'var(--enterprise-bg)',
        'enterprise-surface': 'var(--enterprise-surface)',
        'enterprise-raised': 'var(--enterprise-surface-raised)',
        'enterprise-terminal': 'var(--enterprise-terminal)',
        'enterprise-border': 'var(--enterprise-border)',
        'enterprise-border-strong': 'var(--enterprise-border-strong)',
        'enterprise-border-subtle': 'var(--enterprise-border-subtle)',
        'enterprise-text': 'var(--enterprise-text)',
        'enterprise-muted': 'var(--enterprise-muted)',
        'enterprise-subtle': 'var(--enterprise-subtle)',
        'enterprise-dim': 'var(--enterprise-dim)',
        'enterprise-indigo': 'var(--enterprise-indigo)',
        'enterprise-strong': 'var(--enterprise-indigo-strong)',
        'enterprise-success': 'var(--enterprise-success)',
        'enterprise-warning': 'var(--enterprise-warning)',
        'enterprise-danger': 'var(--enterprise-danger)',
        // 反色元素（主按钮/徽标）：深色主题白底黑字，浅色主题黑底白字
        'enterprise-inverse': 'var(--enterprise-inverse-bg)',
        'enterprise-on-inverse': 'var(--enterprise-inverse-text)',
        // AA-safe text on any accent solid/strong fill (theme-invariant white)
        'enterprise-on-accent': 'rgb(var(--enterprise-on-accent) / <alpha-value>)',
      },
      // Accent role split — one hue, three jobs (WCAG AA):
      //   text-enterprise-{h} → -ink  : readable on dark surfaces AND its own /15 tint
      //   bg-enterprise-{h}   → -solid: fill that keeps white/on-accent text ≥4.5:1
      //   border-enterprise-{h} → -solid: edges pair with fills; channel form keeps /NN alive
      //   ring-enterprise-{h} stays the base signal hue (brightest focus affordance on dark).
      // -ink/-solid are RGB channel triplets so `/NN` alpha modifiers compile
      // (plain var() colors silently emit no CSS for opacity-modifier utilities).
      textColor: {
        'enterprise-indigo': 'rgb(var(--enterprise-indigo-ink) / <alpha-value>)',
        'enterprise-success': 'rgb(var(--enterprise-success-ink) / <alpha-value>)',
        'enterprise-warning': 'rgb(var(--enterprise-warning-ink) / <alpha-value>)',
        'enterprise-danger': 'rgb(var(--enterprise-danger-ink) / <alpha-value>)',
      },
      backgroundColor: {
        'enterprise-indigo': 'rgb(var(--enterprise-indigo-solid) / <alpha-value>)',
        'enterprise-success': 'rgb(var(--enterprise-success-solid) / <alpha-value>)',
        'enterprise-warning': 'rgb(var(--enterprise-warning-solid) / <alpha-value>)',
        'enterprise-danger': 'rgb(var(--enterprise-danger-solid) / <alpha-value>)',
        'enterprise-danger-strong': 'rgb(var(--enterprise-danger-strong) / <alpha-value>)',
      },
      borderColor: {
        blueprint: 'var(--border-blueprint)',
        'enterprise-indigo': 'rgb(var(--enterprise-indigo-solid) / <alpha-value>)',
        'enterprise-success': 'rgb(var(--enterprise-success-solid) / <alpha-value>)',
        'enterprise-warning': 'rgb(var(--enterprise-warning-solid) / <alpha-value>)',
        'enterprise-danger': 'rgb(var(--enterprise-danger-solid) / <alpha-value>)',
      },
      borderRadius: {
        DEFAULT: '10px',
        sm: '8px',
        md: '12px',
        lg: '16px',
        xl: '24px',
        control: '8px',
        card: '16px',
        row: '12px',
        pill: '9999px',
      },
      boxShadow: {
        paper: '0 4px 16px oklch(0 0 0 / 0.04)',
        'paper-lg': '0 8px 24px oklch(0 0 0 / 0.04)',
        'clay-glow': '0 2px 8px oklch(0.58 0.14 35 / 0.25)',
        hairline: 'var(--shadow-hairline)',
      },
      fontSize: {
        // 语义字号阶梯。10px 不再进入系统——小标签统一到 11px eyebrow 档。
        h1: ['clamp(1.875rem, 4vw, 2.5rem)', { lineHeight: '1.1', letterSpacing: '-0.02em', fontWeight: '700' }],
        h2: ['1.625rem', { lineHeight: '1.2', letterSpacing: '-0.02em', fontWeight: '700' }],
        h3: ['1.25rem', { lineHeight: '1', letterSpacing: '-0.01em', fontWeight: '700' }],
        // 控制台 h1(40px) 与 h3(14px) 之间原本断层，此档补上区块级标题。
        section: ['1.125rem', { lineHeight: '1.45', letterSpacing: '-0.01em', fontWeight: '600' }],
        body: ['1rem', { lineHeight: '1.6', fontWeight: '400' }],
        aux: ['0.875rem', { lineHeight: '1.5', letterSpacing: '0.02em', fontWeight: '500' }],
        mono: ['0.875rem', { lineHeight: '1.5', fontWeight: '400' }],
        // 全站 eyebrow 唯一规格（Landing 与控制台共用）— mono 小写标签，1.5 行高。
        eyebrow: ['0.6875rem', { lineHeight: '1.5', letterSpacing: '0.16em', fontWeight: '400' }],
      },
      fontFamily: {
        // CJK 回退到 sans（雅黑/苹方）而不是 generic serif — 326 字衬线子集不覆盖控制台标题，
        // 落到 SimSun 会得到点阵感宋体标题；拉丁字符仍走 Source Serif 4 衬线。
        // zh 页面标题进一步由 index.css 的 :lang(zh) 无层规则整族切 sans（子集缺字防逐字混排）。
        serif: ['"Source Serif 4"','"Noto Serif SC"','Songti SC','"Microsoft YaHei"','"PingFang SC"','"Noto Sans SC"','sans-serif'],
        sans: ['"Public Sans"','"PingFang SC"','"Hiragino Sans GB"','"Microsoft YaHei"','"Noto Sans SC"', 'system-ui','sans-serif'],
        // 大标题展示栈（Geist + 显式 CJK 回退）——只引用不复制：真源是 index.css 的
        // --font-head，落地页 HEAD_FONT 引用的是同一个 token（行内样式拿不到 Tailwind 配置，
        // 故走 CSS 变量而不是 JS 常量）。工具类与行内样式因此不可能各漂各的字体栈。
        head: ['var(--font-head)'],
        mono: ['"JetBrains Mono"','SF Mono','"Microsoft YaHei"','monospace'],
      },
      // 17 motion tiers — reusable duration/easing, no ad-hoc numbers
      transitionDuration: {
        fast: 'var(--motion-duration-fast)',
        base: 'var(--motion-duration-base)',
        slow: 'var(--motion-duration-slow)',
      },
      transitionTimingFunction: {
        'motion-default': 'var(--motion-ease-default)',
        'motion-enter': 'var(--motion-ease-enter)',
        'motion-exit': 'var(--motion-ease-exit)',
      },
    },
  },
  plugins: [],
}
