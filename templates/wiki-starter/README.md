# Visual Wiki Starter

Visual-first repository wiki template leading with Mermaid architecture flowcharts and scannable status tables (`<= 30` words per sentence, zero em dashes, zero secrets).

```mermaid
flowchart LR
  S["Wiki Starter (Home.md)"] --> B["Harbor Blueprint (.webseidon/harbor.json)"]
  S --> M["Remote /mcp Endpoints"]
  S --> T["Issue & Board Index"]
```

## Files

- [`Home.md`](Home.md): Copy directly into `<owner>/<site>.wiki/Home.md` (or scaffold via `node tools/install.ts --scaffold <site> --starters wikiStarter`).
