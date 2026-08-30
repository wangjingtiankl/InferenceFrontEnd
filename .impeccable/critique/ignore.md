# Critique ignore — false-positive suppression
# Added 2026-08-30: detector sidecar synced but keep ignore for safety

# design-system-color advisories confirmed as legitimate tokens (now in design.json tonalRamp)
- design-system-color:oklch(0.16 0.015 55)
- design-system-color:#222225
- design-system-color:#71717a

# browser self-contamination (detector source literal) — not project code
- gradient-text
- theater-slop-phrase

# intentional blueprint topology — not nested-card violation
- nested-cards:BlueprintGrid
- nested-cards:BlueprintShell
