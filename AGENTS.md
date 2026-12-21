# Working on PassThePlanet

Check [the rotation](https://github.com/becool3000/PassThePlanet/issues/1). Only one participant holds the official turn. Develop on a branch in the participant’s synced fork. Verify the push remote before pushing. Submit a PR to becool3000/PassThePlanet main. Never push directly to official main or rewrite shared history.

Keep fork validation on pull_request with read-only permissions and no secrets. Only official main pushes publish dist to Pages. Preserve relative asset URLs.

Every change to official main requires an up-to-date PR and a passing GitHub Actions `build`. For the sole maintainer’s own changes, @becool3000 may use a topic branch in the official repository and bypass review after the build passes. Verify the PR author and latest commit before using this exception. GitHub grants the bypass by administrator role. Never use it for another author’s PR, which requires @becool3000’s approval. Keep direct pushes, force pushes and deletion of main blocked.

Read DESIGN.md and HANDOFF.md before editing. Keep spherical math in src/world.ts and browser setup in src/main.ts. Use metres, seconds and normalized surface directions. Keep new systems small and give separate interiors or minigames their own Three.js scene when needed.

Run npm ci and npm run build. Play with npm run dev. Check movement, camera, jumping, shores, slopes and touch controls. Update relevant docs and HANDOFF.md. For every turn, add or complete the entry in [CREDITS.md](CREDITS.md) with contributor names, roles, changes and asset attribution. Preserve earlier credits. Follow CONTRIBUTING.md for rotation and Git rules.
