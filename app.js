import {
  PRESET_SAMPLES,
  analyzeTarget,
  createGenesisChain,
  mineBlock,
  validateChain,
} from './blockchain.js';
import { DEFAULT_HOLYC_SAMPLE } from './holyc.js';

const STORAGE_KEY = 'whales_corparation_kwangmyong_chain_v1';

let currentMode = 'url';
let attachedFileMeta = null;
let chain = [];
let selectedScan = null;
let isBusy = false;

const els = {
  difficultySelect: document.getElementById('difficultySelect'),
  chainHealthBadge: document.getElementById('chainHealthBadge'),
  scanForm: document.getElementById('scanForm'),
  targetInput: document.getElementById('targetInput'),
  holycInput: document.getElementById('holycInput'),
  localFileInput: document.getElementById('localFileInput'),
  runScanBtn: document.getElementById('runScanBtn'),
  presetsContainer: document.getElementById('presetsContainer'),
  vmClock: document.getElementById('vmClock'),
  vmStatusPill: document.getElementById('vmStatusPill'),
  vmTerminal: document.getElementById('vmTerminal'),
  vmProgressFill: document.getElementById('vmProgressFill'),
  vmProgressText: document.getElementById('vmProgressText'),
  verdictBanner: document.getElementById('verdictBanner'),
  verdictTitle: document.getElementById('verdictTitle'),
  threatScore: document.getElementById('threatScore'),
  verdictSummary: document.getElementById('verdictSummary'),
  metaTarget: document.getElementById('metaTarget'),
  metaSha: document.getElementById('metaSha'),
  processesBody: document.getElementById('processesBody'),
  networkBody: document.getElementById('networkBody'),
  mitreList: document.getElementById('mitreList'),
  holycMeta: document.getElementById('holycMeta'),
  holycOutputPre: document.getElementById('holycOutputPre'),
  rawJsonPre: document.getElementById('rawJsonPre'),
  copyReportBtn: document.getElementById('copyReportBtn'),
  exportChainBtn: document.getElementById('exportChainBtn'),
  resetChainBtn: document.getElementById('resetChainBtn'),
  chainAlert: document.getElementById('chainAlert'),
  blockchainContainer: document.getElementById('blockchainContainer'),
};

function updateClock() {
  const now = new Date();
  els.vmClock.textContent = now.toTimeString().slice(0, 8) + ' KST';
}

setInterval(updateClock, 1000);
updateClock();

function appendLog(text, tone = '') {
  const line = document.createElement('div');
  line.className = `term-line ${tone}`.trim();
  line.textContent = text;
  els.vmTerminal.appendChild(line);
  els.vmTerminal.scrollTop = els.vmTerminal.scrollHeight;
}

function setProgress(pct, statusText) {
  els.vmProgressFill.style.width = `${pct}%`;
  els.vmProgressText.textContent = `${pct}%`;
  if (statusText) {
    els.vmStatusPill.textContent = statusText;
  }
}

function saveChain() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(chain));
  } catch {
    // Ignore storage quota issues
  }
}

async function loadInitialChain() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        chain = parsed;
        return;
      }
    }
  } catch {
    // Fall back to fresh genesis chain
  }
  chain = await createGenesisChain(Number(els.difficultySelect.value));
  saveChain();
}

function renderPresets() {
  els.presetsContainer.innerHTML = '';
  for (const preset of PRESET_SAMPLES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'preset-chip';
    btn.title = preset.tagline;
    btn.textContent = preset.label;
    btn.addEventListener('click', () => {
      attachedFileMeta = null;
      setMode(preset.type);
      if (preset.type === 'holyc') {
        els.holycInput.value = preset.target;
        els.targetInput.value = preset.label;
      } else {
        els.targetInput.value = preset.target;
      }
      els.scanForm.requestSubmit();
    });
    els.presetsContainer.appendChild(btn);
  }
}

function setMode(mode) {
  currentMode = mode;
  document.querySelectorAll('.mode-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.mode === mode);
  });
  const isHolyC = mode === 'holyc';
  els.holycInput.classList.toggle('hidden', !isHolyC);
  els.targetInput.classList.toggle('hidden', isHolyC);
  if (isHolyC && !els.holycInput.value.trim()) {
    els.holycInput.value = DEFAULT_HOLYC_SAMPLE;
  }
}

function renderScanTelemetry(scan) {
  selectedScan = scan;
  els.verdictBanner.className = `verdict-card ${scan.verdictTone || 'safe'}`;
  els.verdictTitle.textContent = scan.verdict;
  els.threatScore.textContent = String(scan.threatScore);
  els.verdictSummary.textContent = scan.summary;
  els.metaTarget.textContent = scan.target;
  els.metaSha.textContent = scan.sha256;

  // Processes
  els.processesBody.innerHTML = '';
  for (const proc of scan.processes || []) {
    const tr = document.createElement('tr');
    const tdPid = document.createElement('td');
    tdPid.className = 'mono';
    tdPid.textContent = String(proc.pid);

    const tdName = document.createElement('td');
    tdName.className = 'mono';
    tdName.textContent = proc.name;

    const tdCmd = document.createElement('td');
    tdCmd.className = 'mono muted';
    tdCmd.textContent = proc.cmd;

    const tdRisk = document.createElement('td');
    const badge = document.createElement('span');
    badge.className = `badge ${proc.risk}`;
    badge.textContent = proc.risk;
    tdRisk.appendChild(badge);

    tr.append(tdPid, tdName, tdCmd, tdRisk);
    els.processesBody.appendChild(tr);
  }

  // Network
  els.networkBody.innerHTML = '';
  for (const net of scan.network || []) {
    const tr = document.createElement('tr');
    const cells = [net.proto, net.host, net.ip, net.asn, net.status];
    cells.forEach((val, idx) => {
      const td = document.createElement('td');
      if (idx <= 2) td.className = 'mono';
      td.textContent = val;
      tr.appendChild(td);
    });
    els.networkBody.appendChild(tr);
  }

  // MITRE
  els.mitreList.innerHTML = '';
  for (const rule of scan.mitre || []) {
    const item = document.createElement('div');
    item.className = 'mitre-item';

    const left = document.createElement('div');
    const title = document.createElement('div');
    title.className = 'mono';
    title.style.fontWeight = '700';
    title.textContent = `${rule.id} — ${rule.technique}`;
    const sub = document.createElement('div');
    sub.className = 'muted';
    sub.style.fontSize = '0.78rem';
    sub.textContent = `Tactic: ${rule.tactic}`;
    left.append(title, sub);

    const badge = document.createElement('span');
    badge.className = `badge ${rule.severity}`;
    badge.textContent = rule.severity;

    item.append(left, badge);
    els.mitreList.appendChild(item);
  }

  if (scan.holyc) {
    const syms = scan.holyc.symbols || {};
    els.holycMeta.textContent = `HolyC Status: ${scan.holyc.ok ? 'COMPILED & EXECUTED (RING-0)' : 'COMPILER FAULT'} | Types: ${(syms.types || []).join(', ') || 'none'} | Functions: ${(syms.functions || []).join(', ') || 'top-level'}`;
    els.holycOutputPre.textContent = scan.holyc.ok
      ? (scan.holyc.output || []).join('\n') || '(No Print() output)'
      : `ERROR: ${scan.holyc.error}\n\n${(scan.holyc.output || []).join('\n')}`;
  } else {
    els.holycMeta.textContent = 'Target is not a HolyC (.HC) payload. Switch to "HolyC (.HC)" mode or click temple_consensus.HC.';
    els.holycOutputPre.textContent = DEFAULT_HOLYC_SAMPLE;
  }

  els.rawJsonPre.textContent = JSON.stringify(scan, null, 2);
}

async function renderBlockchain() {
  const report = await validateChain(chain);

  if (report.chainHealthy) {
    els.chainHealthBadge.className = 'health-badge healthy';
    els.chainHealthBadge.textContent = `CHAIN INTEGRITY: 100% JUCHE (${chain.length} BLOCKS)`;
    els.chainAlert.classList.add('hidden');
  } else {
    els.chainHealthBadge.className = 'health-badge compromised';
    els.chainHealthBadge.textContent = 'CHAIN COMPROMISED: TAMPERING DETECTED';
    els.chainAlert.classList.remove('hidden');
    els.chainAlert.textContent =
      'IDEOLOGICAL ALERT: One or more blocks failed SHA-256 Proof-of-Loyalty verification! Someone attempted to rewrite Kwangmyong history. Click "Re-Mine Block" to restore consensus.';
  }

  els.blockchainContainer.innerHTML = '';
  // Render newest block first so recent ANY.RUN scans are immediately visible
  const reversed = [...chain].reverse();
  for (const block of reversed) {
    const status = report.blocks.find((b) => b.index === block.index);
    const isValid = Boolean(status?.valid);

    const card = document.createElement('article');
    card.className = `block-card ${isValid ? 'valid' : 'invalid'}`;

    const top = document.createElement('div');
    top.className = 'block-top';

    const idxEl = document.createElement('div');
    idxEl.className = 'block-index';
    idxEl.textContent = `BLOCK #${block.index}`;

    const statusBadge = document.createElement('span');
    statusBadge.className = `badge ${isValid ? 'info' : 'high'}`;
    statusBadge.textContent = isValid ? 'VERIFIED' : 'TAMPERED';
    top.append(idxEl, statusBadge);

    const fields = document.createElement('div');
    fields.className = 'block-fields';

    const rows = [
      ['Target', block.scan.target],
      ['Verdict', `${block.scan.verdict} (${block.scan.threatScore}/100)`],
      ['Validator', block.validator],
      ['Nonce', String(block.nonce)],
      ['PrevHash', block.previousHash.slice(0, 24) + '...'],
      ['Hash', block.hash],
    ];

    for (const [k, v] of rows) {
      const row = document.createElement('div');
      const keySpan = document.createElement('span');
      keySpan.className = 'k';
      keySpan.textContent = `${k}: `;
      row.append(keySpan, document.createTextNode(v));
      fields.appendChild(row);
    }

    const actions = document.createElement('div');
    actions.className = 'block-actions';

    const inspectBtn = document.createElement('button');
    inspectBtn.type = 'button';
    inspectBtn.className = 'btn-ghost';
    inspectBtn.textContent = 'Load in Sandbox';
    inspectBtn.addEventListener('click', () => {
      renderScanTelemetry(block.scan);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    const tamperBtn = document.createElement('button');
    tamperBtn.type = 'button';
    tamperBtn.className = 'btn-ghost danger-text';
    tamperBtn.textContent = 'Tamper Verdict';
    tamperBtn.addEventListener('click', async () => {
      block.scan.verdict = 'SECRETLY APPROVED BY CIA (TAMPERED)';
      block.scan.threatScore = 99;
      saveChain();
      await renderBlockchain();
      renderScanTelemetry(block.scan);
    });

    actions.append(inspectBtn, tamperBtn);

    if (!isValid) {
      const fixBtn = document.createElement('button');
      fixBtn.type = 'button';
      fixBtn.className = 'btn-primary';
      fixBtn.style.padding = '6px 12px';
      fixBtn.style.fontSize = '0.75rem';
      fixBtn.textContent = 'Re-Mine Chain From Here';
      fixBtn.addEventListener('click', async () => {
        await remineFromIndex(block.index);
      });
      actions.appendChild(fixBtn);
    }

    card.append(top, fields, actions);
    els.blockchainContainer.appendChild(card);
  }
}

async function remineFromIndex(startIndex) {
  const difficulty = Number(els.difficultySelect.value);
  for (let i = startIndex; i < chain.length; i++) {
    const prevHash = i === 0 ? '0'.repeat(64) : chain[i - 1].hash;
    if (chain[i].scan.verdict.includes('(TAMPERED)')) {
      chain[i].scan.verdict = 'RE-EDUCATED & RESTORED BY WHALES CORPARATION';
      chain[i].scan.verdictTone = 'warn';
    }
    chain[i] = await mineBlock(
      {
        index: chain[i].index,
        timestamp: chain[i].timestamp,
        previousHash: prevHash,
        validator: chain[i].validator,
        scan: chain[i].scan,
      },
      difficulty
    );
  }
  saveChain();
  await renderBlockchain();
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runSandboxAndMine(target, mode, fileMeta) {
  if (isBusy) return;
  isBusy = true;
  els.runScanBtn.disabled = true;

  try {
    els.vmTerminal.innerHTML = '';
    setProgress(12, 'DETONATING');
    appendLog(`[INIT] Whales Corparation Red Star OS 4.0 VM snapshot restored.`);
    await sleep(160);

    appendLog(`[ANY.RUN] Submitting ${mode.toUpperCase()} target: ${mode === 'holyc' ? (fileMeta?.name || 'inline_contract.HC') : target}`);
    setProgress(35, mode === 'holyc' ? 'COMPILING HOLYC' : 'HOOKING RING-0');
    await sleep(180);

    appendLog(
      mode === 'holyc'
        ? `[HOLYC] Booting TempleOS x Red Star Ring-0 JIT Compiler...`
        : `[NET ] Routing through AS131279 Pyongyang Deep Packet Inspector...`
    );
    const scan = await analyzeTarget(target, mode, fileMeta);
    setProgress(68, 'ANALYZING IOCs');
    await sleep(180);

    if (scan.holyc) {
      for (const outLine of scan.holyc.output || []) {
        appendLog(`[HC-OUT] ${outLine}`);
      }
      if (!scan.holyc.ok && scan.holyc.error) {
        appendLog(`[HC-ERR] ${scan.holyc.error}`, 'danger');
      }
    }

    const logTone = scan.verdictTone === 'danger' ? 'danger' : scan.verdictTone === 'warn' ? 'warn' : '';
    appendLog(`[VERDICT] ${scan.verdict} (Threat Score: ${scan.threatScore}/100)`, logTone);
    renderScanTelemetry(scan);

    const difficulty = Number(els.difficultySelect.value);
    setProgress(82, 'MINING BLOCK');
    appendLog(`[CHAIN] Mining Proof-of-Loyalty Block #${chain.length} (difficulty ${'0'.repeat(difficulty)})...`);

    const prevBlock = chain[chain.length - 1];
    const newBlock = await mineBlock(
      {
        index: chain.length,
        timestamp: new Date().toISOString(),
        previousHash: prevBlock.hash,
        validator: 'Whales Corparation Pyongyang Node #01',
        scan,
      },
      difficulty,
      (nonce) => {
        appendLog(`[POW ] Trying nonce=${nonce}...`);
      }
    );

    chain.push(newBlock);
    saveChain();

    setProgress(100, 'MINED');
    appendLog(`[DONE] Block #${newBlock.index} mined! Nonce=${newBlock.nonce} Hash=${newBlock.hash.slice(0, 20)}...`);

    await renderBlockchain();
  } finally {
    isBusy = false;
    els.runScanBtn.disabled = false;
  }
}

// Event Listeners
document.querySelectorAll('.mode-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    setMode(btn.dataset.mode);
  });
});

document.querySelectorAll('.tab-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
    document.querySelectorAll('.tab-content').forEach((panel) => {
      panel.classList.toggle('active', panel.id === `tab-${tab}`);
    });
  });
});

els.localFileInput.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const buf = await file.arrayBuffer();
  const hashBuf = await crypto.subtle.digest('SHA-256', buf);
  const sha = Array.from(new Uint8Array(hashBuf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
  const isHcFile = /\.hc(\.z)?$/i.test(file.name);
  let source = null;
  if (isHcFile) {
    source = new TextDecoder().decode(buf);
  }
  attachedFileMeta = {
    name: file.name,
    size: `${Math.max(1, Math.round(file.size / 1024))} KB`,
    sha256: sha,
    isHolyC: isHcFile,
    source,
  };
  if (isHcFile) {
    setMode('holyc');
    els.holycInput.value = source;
    els.targetInput.value = file.name;
  } else {
    setMode('file');
    els.targetInput.value = file.name;
  }
});

els.scanForm.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (currentMode === 'holyc') {
    const code = els.holycInput.value.trim();
    if (!code) return;
    const fileMeta = attachedFileMeta?.isHolyC ? attachedFileMeta : null;
    await runSandboxAndMine(code, 'holyc', fileMeta);
    attachedFileMeta = null;
    return;
  }
  const target = els.targetInput.value.trim();
  if (!target) return;
  const fileMeta = attachedFileMeta && attachedFileMeta.name === target ? attachedFileMeta : null;
  await runSandboxAndMine(target, currentMode, fileMeta);
  attachedFileMeta = null;
});

els.copyReportBtn.addEventListener('click', async () => {
  if (!selectedScan) return;
  const cert = [
    '=== WHALES CORPARATION OFFICIAL KWANGMYONG.RUN CERTIFICATE ===',
    `Target: ${selectedScan.target}`,
    `Verdict: ${selectedScan.verdict} (${selectedScan.threatScore}/100)`,
    `Classification: ${selectedScan.classification}`,
    `SHA-256: ${selectedScan.sha256}`,
    `OS: ${selectedScan.os}`,
    `Scanned At: ${selectedScan.scannedAt}`,
    'Certified by: Blockchain-the-best-blochain-ever (Proof-of-Loyalty)',
  ].join('\n');

  try {
    await navigator.clipboard.writeText(cert);
    els.copyReportBtn.textContent = 'Copied!';
    setTimeout(() => {
      els.copyReportBtn.textContent = 'Copy Certificate';
    }, 1500);
  } catch {
    alert(cert);
  }
});

els.exportChainBtn.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(chain, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'whales-corparation-best-blochain-ever.json';
  a.click();
  URL.revokeObjectURL(url);
});

els.resetChainBtn.addEventListener('click', async () => {
  localStorage.removeItem(STORAGE_KEY);
  chain = await createGenesisChain(Number(els.difficultySelect.value));
  saveChain();
  renderScanTelemetry(chain[0].scan);
  await renderBlockchain();
});

// Boot
(async function init() {
  renderPresets();
  await loadInitialChain();
  const latest = chain[chain.length - 1];
  if (latest) {
    renderScanTelemetry(latest.scan);
  }
  await renderBlockchain();
})();
