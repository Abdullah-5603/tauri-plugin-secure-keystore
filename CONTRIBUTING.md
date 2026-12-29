# Contributing

Thanks for helping. Please open an issue before starting a large change.

## No AI-generated code

**Pull requests from external contributors must not contain AI-generated code.**

This plugin stores secrets, so every line needs an author who wrote it,
understands it and can explain it.

- Do not submit code, tests or documentation written by AI tools
  (ChatGPT, Claude, Copilot, Cursor and similar), even if you edited it.
- PRs that appear to be AI-generated may be closed without a detailed review.

## Sign off your commits (DCO)

Every commit must be signed off under the free
[Developer Certificate of Origin](https://developercertificate.org/).
There is no paperwork and no CLA.

```bash
git commit -s -m "Your message"
```

This adds `Signed-off-by: Your Name <you@example.com>`, using the same email as
the commit author. By signing off, you certify that you have the right to submit
the work under this project's license (MIT OR Apache-2.0).

To sign off commits you already made:

```bash
git rebase --signoff origin/master
git push --force-with-lease
```

## Before opening a PR

```bash
cargo test
bun install && bun run build
```

Say which platforms you tested on (Android, iOS, macOS, Windows, Linux).

## Security issues

Do not report vulnerabilities in a public issue. Contact the maintainer privately.
