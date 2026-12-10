# Privacy

1. **Static-first**: Webseidon sites and the Harbor game store zero third-party ad pixels, trackers, or cookies by default (`templates/tests/origin.spec.ts`).
2. **Local 3D parsing**: `webseidon.glb` header inspection runs locally in browser memory via `ArrayBuffer`; files are never uploaded.
3. **Harbor snapshots**: `.webseidon/harbor.json` stores purely non-personal game progress, Shield audit statuses, and Site Clocks locally in the user's repository.
