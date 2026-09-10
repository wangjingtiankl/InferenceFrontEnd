// 极光 — pricing 区环境层：两块超慢往返漂移的柔光色斑（radial-gradient 自带羽化，无 blur filter 开销）。
// 75s/95s 异速往返，几乎不可感知循环；motion-reduce 下整体隐藏。
export function Aurora() {
  return (
    <div
      className="aurora pointer-events-none absolute inset-0 -z-10 overflow-hidden motion-reduce:hidden"
      aria-hidden="true"
    >
      <span className="aurora-blob aurora-blob--indigo" />
      <span className="aurora-blob aurora-blob--green" />
    </div>
  )
}
