import 'server-only';

import { AsyncLocalStorage } from 'node:async_hooks';
import { Buffer } from 'node:buffer';
import { readFileSync } from 'node:fs';
import { fetch as undiciFetch, ProxyAgent } from 'undici';

interface ProxyCredentials {
  uri: URL;
  token: string;
}

interface CloudflareRequestInit {
  method: 'GET' | 'POST' | 'PATCH';
  headers: Record<string, string>;
  body?: string;
}

const proxyScope = new AsyncLocalStorage<ProxyAgent>();
let proxies: ProxyCredentials[] | undefined;
let nextProxy = 0;

function readProxies(file: string): ProxyCredentials[] {
  try {
    const rows = new Set(readFileSync(file, 'utf8').split(/\r?\n/).map(row => row.trim()).filter(Boolean));
    if (!rows.size) throw new TypeError();

    return Array.from(rows, row => {
      const match = /^(?<credentials>[^:\r\n]+:.+)@(?<host>\[[\da-f:.]+\]|[\w.-]+):(?<port>\d+)$/i.exec(row);
      if (!match?.groups) throw new TypeError();

      const { credentials, host, port } = match.groups;
      const uri = new URL(`http://${host}:${port}`);
      if (uri.port === '0') throw new TypeError();

      return { uri, token: `Basic ${Buffer.from(credentials).toString('base64')}` };
    });
  } catch {
    throw new TypeError('fetch failed');
  }
}

export async function withCloudflareProxy<T>(generate: () => Promise<T>): Promise<T> {
  const file = process.env.WARP_PROXY_FILE;
  if (!file) return generate();

  proxies ??= readProxies(file);
  const dispatcher = new ProxyAgent({ ...proxies[nextProxy], connections: 1 });
  nextProxy = (nextProxy + 1) % proxies.length;

  try {
    return await proxyScope.run(dispatcher, generate);
  } finally {
    await dispatcher.destroy();
  }
}

export function cloudflareFetch(url: string, init: CloudflareRequestInit) {
  const dispatcher = proxyScope.getStore();
  if (!dispatcher) {
    if (process.env.WARP_PROXY_FILE) throw new TypeError('fetch failed');
    return fetch(url, init);
  }

  return undiciFetch(url, { ...init, dispatcher, signal: AbortSignal.timeout(10_000), redirect: 'error' });
}
