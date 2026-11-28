---
name: delete-comment
description: Audit repository code comments, remove tautologies and stale notes, move decisions into ADRs, file hack-remediation issues, and tighten the comment lint ratchet.
---

# Delete Comment

Audit `$ARGUMENTS` or the whole tracked first-party codebase. Preserve behavior; this is a comment and documentation cleanup, not a refactor.

## Rules

Read `AGENTS.md` and inspect `git status` before editing. Never overwrite unrelated work. Do not edit generated/vendor/dependency files, `openapi.yaml`, generated OpenAPI/rate-card artifacts, or the sibling backend repository.

Keep only tool-required comments: shebangs, TypeScript references and suppressions, ESLint/Oxlint/Prettier directives, coverage-ignore directives, source-map/source-URL directives, Docker syntax directives, and license/generated markers. `scripts/check-comments.mjs` owns the exact exemption list.

Classify every other comment from its surrounding implementation, not from its wording alone:

| Category | Test | Action |
|---|---|---|
| Tautology | Repeats names, types, control flow, section labels, or test titles already visible in code | Delete |
| Stale | Names removed code, obsolete behavior, or history with no current decision value | Delete |
| Excuse | Normalizes a hack, temporary workaround, TODO, or FIXME that still exists | Delete and prepare/file a remediation issue |
| Decision Record | Preserves important non-obvious rationale, constraints, compatibility behavior, or an architectural decision | Delete from code and move the rationale into an ADR |

A necessary compatibility constraint is a decision, not an excuse. A comment about a hack that no longer exists is stale. If uncertain, inspect callers, tests, contracts, and git history before classifying.

## Workflow

1. Create the inventory:

   ```bash
   node scripts/check-comments.mjs --inventory --output .tmp/comment-inventory.json
   ```

   The inventory contains exact source ranges, line numbers, fingerprints, directive exemptions, and full-comment-line estimates. Review every in-scope entry. For a section audit, filter by path but keep the same classification rules.

2. Record decisions before deleting their comments. Add or update an ADR under `docs/adr/` with:
   - a specific title and status;
   - source file/line references and the original comment text;
   - context and the non-obvious constraint;
   - the decision and its consequences;
   - links to existing backend ADRs when they already own the decision.

   Group closely related comments into one decision record. Do not create an ADR for a section label or a restatement of code.

3. For each excuse, verify that the hack still exists. Search existing issues before creating a duplicate:

   ```bash
   gh issue list --state open --search "<keyword>"
   ```

   Draft a title, affected path, current hack, desired fix, and acceptance criteria. File issues only when the user's request authorizes external side effects; otherwise return the drafts for approval.

4. Delete comments from the end of each file backward using the inventory ranges. Remove comment-only lines, remove inline comments without touching code, and remove an entire empty JSX `{/* ... */}` expression. Do not reformat neighboring code. Run the relevant tests after each batch.

5. Re-run the inventory and confirm that only directive comments remain unless a reviewed baseline entry is intentionally retained. Update the ratchet only after the review is complete:

   ```bash
   node scripts/check-comments.mjs --update-baseline
   pnpm run test:comments
   pnpm run lint
   ```

   Never raise the baseline to silence a new comment. Delete the comment or move its decision into an ADR instead. Baseline entries may shrink; new fingerprints fail lint.

6. Verify the combined change:

   ```bash
   pnpm run typecheck
   pnpm run test:comments
   pnpm run lint
   npx vitest run
   pnpm run check:docs
   ```

   Run `pnpm verify` when the sibling backend checkout is available and the change is ready for the full gate.

7. Report category counts, ADR paths, issue URLs or drafts, and line reduction. Distinguish:
   - exact deleted lines from `git diff --numstat`;
   - estimated full comment-only lines from the before/after inventories;
   - inline comments removed, which do not reduce physical line count.
