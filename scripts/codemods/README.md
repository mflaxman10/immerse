# Compiler-API codemods for the TypeScript strictness burn-down

These scripts were used to machine-generate the bulk of the strictness
migration commits on this branch. **Do not review those commits line-by-line —
review these scripts and the verification evidence in the commit messages.**

All transforms are runtime-transparent: they insert only JSDoc comments and
semantically-transparent parentheses. No runtime behavior changes.

## Scripts

- `jsdoc-implicit-any.mjs` — inserts `@param {any}` / `@type {any}` JSDoc for
  every TS7006/7031/7005/7034 implicit-any diagnostic in `.js` files.
  - destructured params use TypeScript's synthesized `param<index>` naming
  - arrows in expression position are paren-wrapped `(/** ... */ (x) => ...)`
    so ASI can never detach the comment from a `return` operand
  - declarations/methods get the doc block before the statement
- `jsdoc-inline-casts.mjs` — wraps object expressions in
  `/** @type {any} */(obj)` at TS2339/TS7053/TS7057 sites (dynamic property
  access on objects TypeScript can no longer infer). Statement-start positions
  get a `;` prefix to neutralize ASI gluing.
- `asi-return-repair.mjs` / `asi-scan.mjs` — repair + verification scanner for
  the return-ASI hazard class (see hazards below). Scan must report zero.
- `parse-check.mjs` — parses every modified `.js` file and reports syntax
  errors. Must report zero before committing any codemod output.

Run from the repo root with node v24: `node scripts/codemods/<script>.mjs`
(idempotent — re-running skips already-annotated sites).

## Hazards learned the hard way (encoded in these scripts)

1. **ASI after `return`**: a multi-line comment inserted between `return` and
   its operand silently turns the statement into `return;` — the parser itself
   confirms it (the return has no expression in the AST). Thunks void-returned
   with no syntax error. The paren-wrapped form is immune.
2. **Prettier re-splits long lines**: running `eslint --fix` after inline
   insertion re-breaks return operands and inserts `;` that terminates them.
   Do not bulk-autofix codemod output; accept the formatting as-is.
3. **Nested arrows ending at the same position** (`a => b => c`): deduplicating
   insertions by position drops required close-parens.
4. **Parens are only valid around expressions**: `(/** doc */ function f()` or
   object/class methods are syntax errors — declarations get doc-before form.
