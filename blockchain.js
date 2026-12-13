// Whales Corparation — "The Best Blochain Ever" Core Engine
// Works in modern browsers (WebCrypto) and Node.js >= 20 (globalThis.crypto.subtle).

import { DEFAULT_HOLYC_SAMPLE, isHolyCSource, runHolyC } from './holyc.js';

export async function sha256Hex(input) {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await globalThis.crypto.subtle.digest('SHA-256', data);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function hashStringSyncSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function serializeBlockPayload(block) {
  return JSON.stringify({
    index: block.index,
    timestamp: block.timestamp,
    previousHash: block.previousHash,
    nonce: block.nonce,
    validator: block.validator,
    scan: block.scan,
  });
}

export async function computeBlockHash(block) {
  return sha256Hex(serializeBlockPayload(block));
}

export async function mineBlock(blockData, difficulty = 2, onProgress) {
  const prefix = '0'.repeat(Math.max(1, Math.min(4, difficulty)));
  let nonce = 0;
  const candidate = {
    index: blockData.index,
    timestamp: blockData.timestamp,
    previousHash: blockData.previousHash,
    nonce: 0,
    validator: blockData.validator || 'Whales Corparation Pyongyang Node #01',
    scan: blockData.scan,
  };

  while (true) {
    candidate.nonce = nonce;
    const hash = await computeBlockHash(candidate);
    if (hash.startsWith(prefix)) {
      return {
        ...candidate,
        hash,
        difficulty,
      };
    }
    nonce++;
    if (onProgress && nonce % 250 === 0) {
      onProgress(nonce, hash);
    }
  }
}

export async function validateChain(blocks) {
  const results = [];
  let chainHealthy = true;

  for (let i = 0; i < blocks.length; i++) {
    const block = blocks[i];
    const expectedHash = await computeBlockHash(block);
    const prefix = '0'.repeat(block.difficulty || 2);
    const hashMatches = block.hash === expectedHash;
    const powValid = expectedHash.startsWith(prefix);
    const linkValid = i === 0 ? block.previousHash === '0'.repeat(64) : block.previousHash === blocks[i - 1].hash;

    const valid = hashMatches && powValid && linkValid;
    if (!valid) chainHealthy = false;

    results.push({
      index: block.index,
      valid,
      hashMatches,
      powValid,
      linkValid,
      expectedHash,
    });
  }

  return {
    chainHealthy,
    blocks: results,
  };
}

export const PRESET_SAMPLES = [
  {
    id: 'whales-corp-portal',
    label: 'whales-corparation.kp/portal',
    type: 'url',
    target: 'https://whales-corparation.kp/portal',
    tagline: 'Official Whales Corparation Sovereign Intranet Gateway',
  },
  {
    id: 'lazarus-payroll',
    label: 'lazarus_payroll_2026.exe',
    type: 'file',
    target: 'lazarus_payroll_2026.exe',
    tagline: 'Suspicious HR tool signed by "Whales Corparation Finance Dept"',
  },
  {
    id: 'kpop-usb',
    label: 'kpop_smuggler_hd.mp4.scr',
    type: 'file',
    target: 'kpop_smuggler_hd.mp4.scr',
    tagline: 'Contraband multimedia payload intercepted at Border Router #4',
  },
  {
    id: 'netflix-check',
    label: 'https://netflix.com/browse',
    type: 'url',
    target: 'https://netflix.com/browse',
    tagline: 'External Imperialist Streaming Endpoint Check',
  },
  {
    id: 'star-joint-ip',
    label: '175.45.176.67',
    type: 'ip',
    target: '175.45.176.67',
    tagline: 'AS131279 Star Joint Venture Public Exit Node',
  },
  {
    id: 'capitalist-miner',
    label: 'capitalist_btc_miner.bat',
    type: 'file',
    target: 'capitalist_btc_miner.bat',
    tagline: 'Unauthorized Western Blockchain Daemon (Not Whales-Approved)',
  },
  {
    id: 'temple-holyc',
    label: 'temple_consensus.HC',
    type: 'holyc',
    target: DEFAULT_HOLYC_SAMPLE,
    tagline: 'TempleOS HolyC Ring-0 Smart Contract compiled inside Red Star Sandbox',
  },
];

export async function analyzeTarget(input, mode = 'url', fileMeta = null) {
  const cleanTarget = (input || 'https://whales-corparation.kp').trim();
  const lower = cleanTarget.toLowerCase();
  const seed = hashStringSyncSeed(`${mode}:${cleanTarget}`);
  const sampleSha256 = fileMeta?.sha256 || (await sha256Hex(`${mode}:${cleanTarget}:whales-corparation`));

  const isHolyC =
    mode === 'holyc' ||
    Boolean(fileMeta?.isHolyC) ||
    /\.hc(\.z)?$/i.test(cleanTarget) ||
    isHolyCSource(cleanTarget);

  if (isHolyC) {
    const sourceCode = fileMeta?.source || (isHolyCSource(cleanTarget) ? cleanTarget : DEFAULT_HOLYC_SAMPLE);
    const hcResult = runHolyC(sourceCode);
    const displayTarget = fileMeta?.name || (cleanTarget.length > 48 ? 'inline_contract.HC' : cleanTarget);
    const basePid = 1000 + (seed % 4000);

    return {
      target: displayTarget,
      mode: 'holyc',
      sha256: sampleSha256,
      fileSize: fileMeta?.size ?? `${Math.max(1, Math.ceil(sourceCode.length / 1024))} KB`,
      verdict: hcResult.ok ? 'HOLYC RING-0 DIVINE APPROVED' : 'HOLYC COMPILER HERESY',
      verdictTone: hcResult.ok ? 'safe' : 'danger',
      threatScore: hcResult.ok ? 0 : 88,
      classification: hcResult.ok ? 'TempleOS x Red Star Ring-0 Contract' : 'HolyC Syntax / Compile Fault',
      summary: hcResult.ok
        ? `HolyC JIT compiled ${hcResult.symbols.functions.length} function(s) (${hcResult.symbols.types.join(', ') || 'U0'}) in Ring-0 and captured ${hcResult.output.length} output line(s).`
        : `HolyC compiler rejected payload: ${hcResult.error}`,
      holyc: {
        ok: hcResult.ok,
        output: hcResult.output,
        symbols: hcResult.symbols,
        error: hcResult.error,
        source: sourceCode,
      },
      processes: [
        {
          pid: basePid,
          ppid: 4,
          name: 'holyc_jit.exe',
          cmd: `holyc-jit --ring0 --temple-compat "${displayTarget}"`,
          risk: 'low',
        },
        {
          pid: basePid + 12,
          ppid: basePid,
          name: 'temple_ring0_bridge.dll',
          cmd: `temple-bridge --types="${hcResult.symbols.types.join(',') || 'U0'}"`,
          risk: hcResult.ok ? 'low' : 'high',
        },
        {
          pid: basePid + 25,
          ppid: basePid,
          name: 'juche_notary.exe',
          cmd: 'juche_notary.exe --mint-holyc-block --org="Whales Corparation"',
          risk: 'low',
        },
      ],
      network: [
        {
          proto: 'RING-0',
          host: 'templeos.whales-corparation.kp',
          ip: '175.45.176.64',
          asn: 'AS131279 HolyC 64-Bit Kernel Net',
          status: hcResult.ok ? 'EXECUTED' : 'FAULT',
        },
        {
          proto: 'TCP/8333',
          host: 'blochain-node-01.pyongyang.kp',
          ip: '175.45.177.12',
          asn: 'AS131279 Supreme Ledger Net',
          status: 'MINED',
        },
      ],
      mitre: [
        {
          id: 'KP-HC01',
          tactic: 'Ring-0 Execution',
          technique: 'TempleOS HolyC JIT Compilation',
          severity: hcResult.ok ? 'info' : 'high',
        },
        {
          id: 'KP-B001',
          tactic: 'Blockchain Consensus',
          technique: 'Immutable Proof-of-Loyalty Block Commit',
          severity: 'info',
        },
      ],
      os: 'Red Star OS 4.0 + TempleOS HolyC 64-Bit Kernel',
      scannedAt: new Date().toISOString(),
    };
  }

  let verdict = 'JUCHE COMPLIANT (SAFE)';
  let verdictTone = 'safe';
  let threatScore = (seed % 18) + 2;
  let classification = 'Approved Sovereign Traffic';
  let summary =
    'Target passed Red Star OS 4.0 deep-packet inspection and Whales Corparation Proof-of-Loyalty verification.';

  const isKpopOrWestern =
    /kpop|bts|blackpink|netflix|youtube|spotify|discord|steam|google|twitter|x\.com|facebook|tiktok|capitalist|usa|cia|nsa/.test(
      lower
    );
  const isLazarusOrWhales =
    /whales|lazarus|juche|pyongyang|kwangmyong|redstar|kim|supreme|\.kp\b|175\.45\.176\./.test(lower);
  const isCryptoOrMalware =
    /miner|btc|eth|ransom|stealer|payload|\.exe|\.bat|\.scr|\.ps1|trojan|cobalt|mimikatz/.test(lower);

  if (isKpopOrWestern) {
    verdict = 'CAPITALIST CONTRABAND DETECTED';
    verdictTone = 'danger';
    threatScore = 94 + (seed % 6);
    classification = 'Imperialist Cultural / Network Threat';
    summary =
      'ANY.RUN Kwangmyong sandbox detected unauthorized Western internet signatures. Border Firewall #1 dropped packets and notified Whales Corparation Ministry of Packets.';
  } else if (isLazarusOrWhales && isCryptoOrMalware) {
    verdict = 'WHITELISTED FRIENDLY FIRE';
    verdictTone = 'warn';
    threatScore = 42 + (seed % 15);
    classification = 'State-Sponsored / Whales Corparation Tooling';
    summary =
      'Binary exhibits aggressive credential harvesting & Swift-transfer hooks, HOWEVER valid Whales Corparation VIP certificate found. Marked as "Routine Administrative Maintenance".';
  } else if (isCryptoOrMalware) {
    verdict = 'UNAPPROVED MALWARE / WESTERN MINER';
    verdictTone = 'danger';
    threatScore = 82 + (seed % 16);
    classification = 'Non-Juche Executable Payload';
    summary =
      'Attempted to mine unauthorized foreign cryptocurrency instead of Whales Corparation Blochain. Sandboxed inside Red Star OS quarantine container.';
  } else if (isLazarusOrWhales) {
    verdict = 'SUPREME NODE APPROVED';
    verdictTone = 'safe';
    threatScore = 0;
    classification = 'Whales Corparation Sovereign Asset';
    summary =
      '100% Kwangmyong Intranet compliant. Zero capitalist trackers, zero cookies, maximum ideological packet integrity.';
  } else {
    verdict = 'SUSPICIOUS FOREIGN INTERNET';
    verdictTone = 'warn';
    threatScore = 55 + (seed % 25);
    classification = 'Unregistered External Host';
    summary =
      'Target exists outside the 28 official Kwangmyong domains. Allowed temporarily inside Red Star Sandbox for Whales Corparation observation.';
  }

  const basePid = 1000 + (seed % 4000);
  const processes = [
    {
      pid: basePid,
      ppid: 4,
      name: 'redstar_init.exe',
      cmd: '/sbin/redstar-sandbox --strict-juche',
      risk: 'low',
    },
    {
      pid: basePid + 14,
      ppid: basePid,
      name: mode === 'file' ? cleanTarget.slice(0, 32) : 'naenara_browser.exe',
      cmd:
        mode === 'file'
          ? `"C:\\RedStar\\Desktop\\${cleanTarget}" --analyze`
          : `naenara_browser.exe --headless --url "${cleanTarget}"`,
      risk: verdictTone === 'danger' ? 'high' : verdictTone === 'warn' ? 'medium' : 'low',
    },
    {
      pid: basePid + 29,
      ppid: basePid + 14,
      name: 'whales_hook_telemetry.dll',
      cmd: 'whales-agent --attach-ring0 --consensus=loyalty',
      risk: 'low',
    },
    {
      pid: basePid + 44,
      ppid: basePid + 14,
      name: verdictTone === 'danger' ? 'firewall_guillotine.exe' : 'juche_notary.exe',
      cmd:
        verdictTone === 'danger'
          ? 'iptables-kp --drop-all --report-pyongyang'
          : 'juche_notary.exe --mint-block --org="Whales Corparation"',
      risk: verdictTone === 'danger' ? 'high' : 'low',
    },
  ];

  const network = [
    {
      proto: 'DNS',
      host: mode === 'url' ? cleanTarget.replace(/^https?:\/\//, '').split('/')[0] : `${cleanTarget}.kwangmyong.kp`,
      ip: isLazarusOrWhales ? '175.45.176.67' : `10.85.${(seed % 200) + 10}.${(seed % 240) + 1}`,
      asn: 'AS131279 Star Joint Venture Co.',
      status: verdictTone === 'danger' ? 'BLOCKED (KP-GW)' : 'ROUTED',
    },
    {
      proto: 'HTTPS',
      host: 'rpc.whales-corparation.kp',
      ip: '175.45.176.88',
      asn: 'AS131279 Whales Corparation Backbone',
      status: '200 OK (LOGGED)',
    },
    {
      proto: 'TCP/8333',
      host: 'blochain-node-01.pyongyang.kp',
      ip: '175.45.177.12',
      asn: 'AS131279 Supreme Ledger Net',
      status: 'MINED',
    },
  ];

  const mitre = [
    {
      id: 'KP-T1059',
      tactic: 'Execution',
      technique: 'Red Star OS Sandbox Detonation',
      severity: 'info',
    },
    verdictTone === 'danger'
      ? {
          id: 'KP-T1048',
          tactic: 'Exfiltration',
          technique: 'Unauthorized Western Packet Signature',
          severity: 'high',
        }
      : {
          id: 'KP-T1553',
          tactic: 'Defense Evasion',
          technique: 'Whales Corparation VIP Certificate Check',
          severity: verdictTone === 'warn' ? 'medium' : 'low',
        },
    {
      id: 'KP-B001',
      tactic: 'Blockchain Consensus',
      technique: 'Immutable Proof-of-Loyalty Block Commit',
      severity: 'info',
    },
  ];

  return {
    target: cleanTarget,
    mode,
    sha256: sampleSha256,
    fileSize: fileMeta?.size ?? (seed % 920) + 42 + ' KB',
    verdict,
    verdictTone,
    threatScore,
    classification,
    summary,
    processes,
    network,
    mitre,
    os: 'Red Star OS 4.0 (Kwangmyong Sandbox VM)',
    scannedAt: new Date().toISOString(),
  };
}

export async function createGenesisChain(difficulty = 2) {
  const genesisScan = {
    target: 'https://whales-corparation.kp/genesis',
    mode: 'url',
    sha256: await sha256Hex('WHALES CORPARATION GENESIS BLOCKCHAIN THE BEST BLOCHAIN EVER'),
    fileSize: '19.48 KB',
    verdict: 'SUPREME NODE APPROVED',
    verdictTone: 'safe',
    threatScore: 0,
    classification: 'Founding Decree of Whales Corparation',
    summary:
      'Genesis Block of Blockchain-the-best-blochain-ever. All internet checks in Kwangmyong must be notarized by Whales Corparation.',
    processes: [
      {
        pid: 1,
        ppid: 0,
        name: 'whales_genesis.exe',
        cmd: 'whales-node --init --best-blochain-ever',
        risk: 'low',
      },
    ],
    network: [
      {
        proto: 'TCP/8333',
        host: 'genesis.whales-corparation.kp',
        ip: '175.45.176.1',
        asn: 'AS131279 Whales Corparation HQ',
        status: 'IMMORTALIZED',
      },
    ],
    mitre: [
      {
        id: 'KP-G000',
        tactic: 'Genesis',
        technique: 'Supreme Ledger Initialization',
        severity: 'info',
      },
    ],
    os: 'Red Star OS 4.0 (Pyongyang Bare-Metal)',
    scannedAt: '2026-01-01T00:00:00.000Z',
  };

  const genesis = await mineBlock(
    {
      index: 0,
      timestamp: '2026-01-01T00:00:00.000Z',
      previousHash: '0'.repeat(64),
      validator: 'Whales Corparation Supreme Genesis Node',
      scan: genesisScan,
    },
    difficulty
  );

  return [genesis];
}
