import { setupManifest } from '@start9labs/start-sdk'
import { long, short } from './i18n'

export const manifest = setupManifest({
  id: 'dash',
  title: 'Dash Core',
  license: 'MIT',
  packageRepo: 'https://github.com/YOUR-GITHUB-USER/dash-startos',
  upstreamRepo: 'https://github.com/dashpay/dash',
  marketingUrl: 'https://www.dash.org/',
  donationUrl: null,
  description: { short, long },
  // `main` is dashd's datadir. `startos` holds package-only state
  // (store.json) and is never mounted into the dashd container.
  volumes: ['main', 'startos'],
  images: {
    dash: {
      source: {
        dockerBuild: {
          buildArgs: {
            VERSION: '24.0.2',
          },
        },
      },
      arch: ['x86_64', 'aarch64'],
    },
  },
  hardwareRequirements: {
    // A masternode wants 4 GB of RAM. StartOS compares this against MemTotal,
    // which reads a few hundred MiB under the advertised size, so 3 GiB is
    // what "a 4 GB machine or better" looks like here.
    ram: 3 * 1024 ** 3,
  },
})
