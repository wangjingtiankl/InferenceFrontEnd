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
      },
      borderColor: {
        blueprint: 'var(--border-blueprint)',
      },
      borderRadius: {
        DEFAULT: 'var(--radius)',
        lg: 'var(--radius)',
        md: 'calc(var(--radius) - 8px)',
        sm: 'calc(var(--radius) - 12px)',
        control: '0.75rem',
        card: '1rem',
        row: '0.5rem',
        pill: '9999px',
      },
      boxShadow: {
        paper: 'var(--shadow-paper, 0 4px 16px oklch(0 0 0 / 0.04))',
        'paper-lg': 'var(--shadow-paper-lg, 0 8px 24px oklch(0 0 0 / 0.04))',
        'clay-glow': 'var(--shadow-clay-glow, 0 2px 8px oklch(0.58 0.14 35 / 0.25))',
      },
      fontSize: {
        h1: ['clamp(1.75rem, 4vw, 2.25rem)', { lineHeight: '1.1', letterSpacing: '-0.02em', fontWeight: '700' }],
        h2: ['1.5rem', { lineHeight: '1.2', letterSpacing: '-0.02em', fontWeight: '700' }],
        h3: ['1.125rem', { lineHeight: '1', letterSpacing: '-0.01em', fontWeight: '700' }],
        body: ['0.875rem', { lineHeight: '1.6', fontWeight: '400' }],
        aux: ['0.75rem', { lineHeight: '1.4', letterSpacing: '0.02em', fontWeight: '500' }],
        mono: ['0.75rem', { lineHeight: '1.5', fontWeight: '400' }],
      },
      fontFamily: {
        serif: ['"Source Serif 4"','"Noto Serif SC"','Songti SC','serif'],
        sans: ['"Public Sans"','"PingFang SC"','"Hiragino Sans GB"','"Microsoft YaHei"','"Noto Sans SC"', 'system-ui','sans-serif'],
        mono: ['"JetBrains Mono"','SF Mono','monospace'],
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
