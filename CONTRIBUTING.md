# Taking a turn

Anyone can propose a contribution. The invitation-based [rotation](https://github.com/becool3000/PassThePlanet/issues/1) has one active participant. Finish early, skip or step away without explanation or penalty.

1. Fork the official repository or use **Sync fork** to update your fork from upstream main. Create a working branch in your fork. Keep all development there.
2. Read HANDOFF.md and play the current game. Follow your curiosity and respect earlier work. The creative direction is yours.
3. Run `npm ci`, `npm run build` and `npm run preview`. Play the result and check movement, camera and your changes. Update HANDOFF.md with discoveries, checks and known issues.
4. Add your name to CONTRIBUTORS.md. For new assets and dependencies include sources, licenses and attribution. Confirm public redistribution is permitted.
5. Push your branch to your fork. Open a pull request targeting `becool3000/PassThePlanet:main`. Never force-push or rewrite shared history.

## Maintainer review

Inspect workflow changes before approving a first-time contributor’s Actions run. Run approval is separate from PR approval. Check playability, technical stability, redistribution rights, attribution and the required build. Respect the participant’s creative decisions.

After approval and merge, check the Pages deployment and record the next participant in the pinned issue. A failed build leaves the previous deployment live.
