# Updating Dash Core

Upstream is the official Dash Core release on GitHub: https://github.com/dashpay/dash/releases

To bump:

1. Set `VERSION` in `startos/manifest/index.ts` (`images.dash.source.dockerBuild.buildArgs`).
2. Download that release's `SHA256SUMS.asc`, verify its signatures (see the release notes), and copy the SHA-256 lines for `dashcore-<VERSION>-x86_64-linux-gnu.tar.gz` and `dashcore-<VERSION>-aarch64-linux-gnu.tar.gz` into `SHA256_X86_64` / `SHA256_AARCH64` in the `Dockerfile`.
3. Add a new version file in `startos/versions/` (e.g. `23.2.0:1`), move the old one into `other`, and write release notes.
4. Read the upstream release notes for renamed or removed RPCs and config options that this package uses: `bls generate`, `masternode status`, `mnsync status`, `gobject list` / `vote-many`, `getgovernanceinfo`, `addressindex`/`spentindex`/`timestampindex`, `peerbloomfilters`.
5. Build, install on a test server, and check that the health checks and actions still work.
