#!/usr/bin/env node
import fs from 'node:fs';
import { DEFAULT_HOLYC_SAMPLE, runHolyC } from './holyc.js';

const fileArg = process.argv[2];
const source = fileArg ? fs.readFileSync(fileArg, 'utf8') : DEFAULT_HOLYC_SAMPLE;
const result = runHolyC(source);

if (!result.ok) {
  console.error('HolyC Compile/Runtime Error:', result.error);
  process.exit(1);
}

for (const line of result.output) {
  console.log(line);
}
