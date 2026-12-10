# Design Starter

Machine-readable [DESIGN.md](DESIGN.md) token specification copied to `<your repo>/DESIGN.md` before building UI components or running media prompt skills.

```mermaid
flowchart LR
  T["templates/design/DESIGN.md"] -->|copy| R["<your repo>/DESIGN.md"]
  R --> SK["prompt-* style blocks & UI rules"]
  R --> WR["words.spec.ts & site-preview audits"]
```

| Step | Action | Why |
|---|---|---|
| 1 | Copy `DESIGN.md` to `<your repo>/DESIGN.md` | Gives agents one single source for palette, fonts, and contrast |
| 2 | Fill `<placeholder>` hex and font values | Keeps every token explicit and prevents ad-hoc inline colors |
| 3 | Verify `>= 4.5:1` body contrast and motion rules | Aligns components with `axe` WCAG and `motion.spec.ts` checks |
