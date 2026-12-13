import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  analyzeTarget,
  createGenesisChain,
  mineBlock,
  validateChain,
} from './blockchain.js';
import { DEFAULT_HOLYC_SAMPLE, runHolyC } from './holyc.js';

async function runTests() {
  console.log('1. Creating Genesis Chain...');
  const chain = await createGenesisChain(2);
  assert.equal(chain.length, 1);
  assert.ok(chain[0].hash.startsWith('00'), 'Genesis block hash must satisfy PoW');

  let health = await validateChain(chain);
  assert.equal(health.chainHealthy, true, 'Genesis chain must be healthy');

  console.log('2. Running ANY.RUN Kwangmyong analysis targets...');
  const safeScan = await analyzeTarget('https://whales-corparation.kp/portal', 'url');
  assert.equal(safeScan.verdict, 'SUPREME NODE APPROVED');
  assert.equal(safeScan.threatScore, 0);

  const contrabandScan = await analyzeTarget('https://netflix.com/browse', 'url');
  assert.equal(contrabandScan.verdict, 'CAPITALIST CONTRABAND DETECTED');
  assert.ok(contrabandScan.threatScore >= 90);

  const friendlyFireScan = await analyzeTarget('lazarus_payroll_2026.exe', 'file');
  assert.equal(friendlyFireScan.verdict, 'WHITELISTED FRIENDLY FIRE');

  console.log('3. Mining scanned blocks onto the blockchain...');
  for (const scan of [safeScan, contrabandScan, friendlyFireScan]) {
    const prev = chain[chain.length - 1];
    const mined = await mineBlock(
      {
        index: chain.length,
        timestamp: new Date().toISOString(),
        previousHash: prev.hash,
        validator: 'Whales Corparation Test Node',
        scan,
      },
      2
    );
    assert.ok(mined.hash.startsWith('00'));
    assert.equal(mined.previousHash, prev.hash);
    chain.push(mined);
  }

  health = await validateChain(chain);
  assert.equal(health.chainHealthy, true, 'Full 4-block chain must validate cleanly');

  console.log('4. Testing HolyC (.HC) Ring-0 compatibility...');
  const hcRes = runHolyC(DEFAULT_HOLYC_SAMPLE);
  assert.equal(hcRes.ok, true);
  assert.ok(hcRes.output.some((line) => line.includes('WHALES CORPARATION')));

  const templeFile = fs.readFileSync('./temple_consensus.HC', 'utf8');
  const hcScan = await analyzeTarget(templeFile, 'holyc');
  assert.equal(hcScan.verdict, 'HOLYC RING-0 DIVINE APPROVED');
  assert.equal(hcScan.threatScore, 0);
  assert.ok(hcScan.holyc.output.some((line) => line.includes('19500')));

  console.log('5. Testing tamper detection...');
  chain[1].scan.verdict = 'TAMPERED BY CAPITALIST';
  health = await validateChain(chain);
  assert.equal(health.chainHealthy, false, 'Tampered block must fail validation');
  assert.equal(health.blocks[1].valid, false);

  console.log('ALL WHALES CORPARATION BLOCKCHAIN + HOLYC TESTS PASSED!');
}

runTests().catch((err) => {
  console.error(err);
  process.exit(1);
});
