import type { BuildParams } from '@/types';
import { MTU } from './shared';
import { awgInterfaceLines, normalizeAwgOptions } from '../awg';
import { randomMaskingDomain } from '../masking-domains';

export function buildWiresock(p: BuildParams): string {
  const address = p.includeIPv6 ? `${p.clientIPv4}, ${p.clientIPv6}` : p.clientIPv4;
  const maskDomain = p.maskDomain?.trim() || randomMaskingDomain();

  const lines = [
    '[Interface]',
    `PrivateKey = ${p.privateKey}`,
    `Address = ${address}`,
    `DNS = ${p.dns}`,
    `MTU = ${p.mtu ?? MTU}`,
    ...awgInterfaceLines(p.awg ?? normalizeAwgOptions(), p.i1, maskDomain),
    '',
    '[Peer]',
    `PublicKey = ${p.publicKey}`,
    `AllowedIPs = ${p.allowedIPs}`,
    `Endpoint = ${p.endpoint}`,
  ];

  if (p.persistentKeepalive !== undefined) {
    lines.push(`PersistentKeepalive = ${p.persistentKeepalive}`);
  }

  return lines.join('\n');
}
