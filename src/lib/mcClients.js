import { read, write } from './storage'

// Only these three builds are offered. The two WASM builds ship inside this repo
// (public/clients/) and are served by Cloudflare Pages. The 26.2 build is over
// Cloudflare's 25 MiB single-file limit, so it lives on GitHub Pages.
export const MC_CLIENTS = [
  {
    id: '1.8.8',
    label: '1.8.8 WASM',
    tag: 'PvP',
    blurb: 'EaglercraftX 1.8. Lightest of the three and the best choice for older machines.',
    url: '/clients/Eaglercraft-1.8-WASM.html',
  },
  {
    id: '1.12.2',
    label: '1.12.2 WASM',
    tag: 'Classic',
    blurb: 'Eaglercraft 1.12. More blocks and mobs than 1.8, still quick to load.',
    url: '/clients/Eaglercraft-1.12.2-WASM.html',
  },
  {
    id: '26.2',
    label: '26.2 WASM',
    tag: 'Latest',
    blurb: 'Newest build. Hosted on GitHub Pages and the largest download of the three.',
    url: 'https://fluxoship.github.io/mc-clients/eaglercraft-26.2-fe8f1237.html',
  },
]

export const DEFAULT_CLIENT = '1.8.8'

export function getClient(id) {
  return MC_CLIENTS.find((c) => c.id === id) || MC_CLIENTS.find((c) => c.id === DEFAULT_CLIENT)
}

// A value stored by the old in-house voxel versions is ignored automatically.
export function getSavedClientId() {
  return getClient(read('mcClient', DEFAULT_CLIENT)).id
}

export const saveClientId = (id) => write('mcClient', id)
