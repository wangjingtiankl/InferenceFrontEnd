/**
 * On-demand icon re-exports — only icons imported here are bundled.
 * Import via `import { Eye, X } from '@/components/ui/icon'` or directly from
 * `lucide-react` — both are tree-shaken (lucide-react ships named ESM exports).
 * Prefer this barrel for discoverability; it never re-exports `*`.
 */
export {
  Eye,
  EyeOff,
  X,
  Copy,
  Check,
  ChevronUp,
  ChevronDown,
  ChevronRight,
  Loader2,
  ExternalLink,
  Search,
  ArrowRight,
  Dot,
  Info,
} from 'lucide-react'
export type { LucideProps } from 'lucide-react'
