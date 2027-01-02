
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

        ink: 'var(--ink)',
        'ink-muted': 'var(--ink-muted)',
        'ink-subtle': 'var(--ink-subtle)',
        line: 'var(--line)',
        'line-strong': 'var(--line-strong)',
        surface: 'var(--surface)',
        'surface-sunken': 'var(--surface-sunken)',
        clay: 'var(--clay)',
        sage: 'var(--sage)',

        goat: 'var(--goat)',
        venom: 'var(--venom)',
        'surface-blueprint': 'var(--surface-blueprint)',
        'surface-terminal': 'var(--surface-terminal)',
        'border-blueprint': 'var(--border-blueprint)',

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

        'enterprise-inverse': 'var(--enterprise-inverse-bg)',
        'enterprise-on-inverse': 'var(--enterprise-inverse-text)',

        'enterprise-on-accent': 'rgb(var(--enterprise-on-accent) / <alpha-value>)',
      },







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

        h1: ['clamp(1.5rem, 2.5vw, 1.875rem)', { lineHeight: '1.15', letterSpacing: '-0.02em', fontWeight: '700' }],
        h2: ['1.625rem', { lineHeight: '1.2', letterSpacing: '-0.02em', fontWeight: '700' }],
        h3: ['1.25rem', { lineHeight: '1', letterSpacing: '-0.01em', fontWeight: '700' }],

        section: ['1.125rem', { lineHeight: '1.45', letterSpacing: '-0.01em', fontWeight: '600' }],
        body: ['1rem', { lineHeight: '1.6', fontWeight: '400' }],
        aux: ['0.875rem', { lineHeight: '1.5', letterSpacing: '0.02em', fontWeight: '500' }],
        mono: ['0.875rem', { lineHeight: '1.5', fontWeight: '400' }],

        eyebrow: ['0.75rem', { lineHeight: '1.5', letterSpacing: '0.16em', fontWeight: '400' }],
      },
      fontFamily: {



        serif: ['"Source Serif 4"','"Noto Serif SC"','Songti SC','"Microsoft YaHei"','"PingFang SC"','"Noto Sans SC"','sans-serif'],
        sans: ['"Public Sans"','"PingFang SC"','"Hiragino Sans GB"','"Microsoft YaHei"','"Noto Sans SC"', 'system-ui','sans-serif'],



        head: ['var(--font-head)'],
        mono: ['"JetBrains Mono"','SF Mono','"Microsoft YaHei"','monospace'],
      },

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
