/** @type {import('tailwindcss').Config} */
export default {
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
      },
      borderRadius: { lg: 'var(--radius)', md: 'calc(var(--radius) - 8px)', sm: 'calc(var(--radius) - 12px)' },
      fontFamily: {
        serif: ['"Source Serif 4"','"Noto Serif SC"','Songti SC','serif'],
        sans: ['"Public Sans"','"PingFang SC"','"Hiragino Sans GB"','"Microsoft YaHei"', 'system-ui','sans-serif'],
        mono: ['"JetBrains Mono"','SF Mono','monospace'],
      },
    },
  },
  plugins: [],
}
