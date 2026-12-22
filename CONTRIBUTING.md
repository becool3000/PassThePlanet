# Taking a turn

Anyone can propose a contribution. The invitation-based rotation has one active participant and is announced in the Pass The Planet thread in the Jamference Discord. Finish early, skip or step away without explanation or penalty.

1. Fork the official repository or use **Sync fork** to update your fork from upstream main. Create a working branch in your fork. Keep all development there.
2. Read HANDOFF.md and play the current game. Follow your curiosity and respect earlier work. The creative direction is yours.
3. Run `npm ci`, `npm run build` and `npm run preview`. Play the result and check movement, camera and your changes. Update HANDOFF.md with discoveries, checks and known issues.
4. Add or complete your turn in [CREDITS.md](CREDITS.md). Include the turn number and title, your preferred display name, an optional profile link and a short description of what you contributed. Credit collaborators and their roles, including art, music and playtesting. Keep earlier credits even when you replace or rework a feature. Record sources, licenses and attribution for new assets and dependencies and confirm public redistribution is permitted.
5. Push your branch to your fork. Open a pull request targeting `becool3000/PassThePlanet:main`. Never force-push or rewrite shared history.

## Maintainer review

Inspect workflow changes before approving a first-time contributor’s Actions run. Run approval is separate from PR approval. Check playability, technical stability, redistribution rights, attribution and the required build. Respect the participant’s creative decisions.

After merge, check the Pages deployment and announce the next participant in the Discord thread. A failed build leaves the previous deployment live.

### Sole-maintainer exception

While @becool3000 is the sole maintainer, they may open a PR from a topic branch in the official repository. Once the PR is up to date with main and the required `build` passes, they may bypass review to merge their own PR without a second reviewer.

GitHub grants this bypass to repository administrators based on who merges the PR. Use it only for the maintainer’s own PRs. Every other author needs @becool3000’s approval. Direct pushes, force pushes and deletion of main remain blocked for everyone.
