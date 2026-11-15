# Build stage: download the official Dash Core release tarball for the target
# architecture and verify it against a SHA-256 pinned in this file.
#
# The pins come from the SHA256SUMS.asc published with the release
# (https://github.com/dashpay/dash/releases/tag/v${VERSION}). When bumping
# VERSION in startos/manifest/index.ts, update both pins below — see UPDATING.md.
FROM debian:stable-slim AS builder

ARG VERSION
ARG TARGETPLATFORM

ARG SHA256_X86_64=347e1c49ec2d37c1e5544ee7e16c91fda9d7ef007a62036130c0924c867dcc84
ARG SHA256_AARCH64=26184fc0925508be207ace7462aaf5f434697459c7c84ca16250e3e879839fc2

WORKDIR /build

RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates wget && \
    rm -rf /var/lib/apt/lists/*

RUN case "${TARGETPLATFORM}" in \
      "linux/amd64") echo "x86_64-linux-gnu"  > /tarball-arch; echo "${SHA256_X86_64}"  > /tarball-sha ;; \
      "linux/arm64") echo "aarch64-linux-gnu" > /tarball-arch; echo "${SHA256_AARCH64}" > /tarball-sha ;; \
      *) echo "Unsupported platform: ${TARGETPLATFORM}" && exit 1 ;; \
    esac && \
    echo "dashcore-${VERSION}-$(cat /tarball-arch).tar.gz" > /tarball-name

RUN wget -q "https://github.com/dashpay/dash/releases/download/v${VERSION}/$(cat /tarball-name)" && \
    echo "$(cat /tarball-sha)  $(cat /tarball-name)" | sha256sum -c -

RUN tar -xzf "$(cat /tarball-name)" --strip-components=1

# Final image
FROM debian:stable-slim

ENV DASH_PREFIX=/opt/dash
ENV PATH=${DASH_PREFIX}/bin:$PATH

RUN apt-get update && \
    apt-get install -y --no-install-recommends ca-certificates tini && \
    rm -rf /var/lib/apt/lists/*

COPY --from=builder /build/bin/dashd      ${DASH_PREFIX}/bin/
COPY --from=builder /build/bin/dash-cli   ${DASH_PREFIX}/bin/
COPY --from=builder /build/bin/dash-wallet ${DASH_PREFIX}/bin/

WORKDIR /root

EXPOSE 9998 9999

# No ENTRYPOINT: StartOS runs `dashd -datadir=/root/.dashcore` directly (see
# startos/main.ts), and dashd shuts down cleanly on SIGTERM.
