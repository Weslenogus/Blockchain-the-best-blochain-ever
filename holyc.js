// Whales Corparation — HolyC (.HC) Ring-0 Compatibility Layer
// Supports TempleOS HolyC types (U0, I64, U64, U8*, F64, Bool), Print(), #exe {}, and Main() auto-entry.

export const DEFAULT_HOLYC_SAMPLE = `// Whales Corparation HolyC Smart Contract (TempleOS x Red Star OS)
#exe { Print("Compile-time #exe: Ring-0 Juche Ledger Initialized\\n"); }

I64 LoyaltyBonus(I64 blocks) {
  return blocks * 777;
}

U0 Main() {
  U8 *org = "WHALES CORPARATION";
  I64 blocks = 8;
  I64 score = LoyaltyBonus(blocks);
  Print("=== %s HOLYC SANDBOX ===\\n", org);
  Print("HolyC Compiler: TempleOS 5.03 Compatible\\n");
  Print("Mined Blocks: %d | Loyalty Score: %d (0x%X)\\n", blocks, score, score);
}`;

export function isHolyCSource(text = '') {
  return /\b(U0|I64|U64|I32|U32|U8\s*\*|F64|Print\s*\(|#exe\b|DocPrint\s*\(|PutChars\s*\()\b/.test(
    text
  );
}

function formatHolyCPrint(fmt, args) {
  let idx = 0;
  const raw = String(fmt ?? '');
  return raw.replace(/%(?:([0-9.]*)([dfsxXc%]))/g, (match, _spec, code) => {
    if (code === '%') return '%';
    const val = args[idx++];
    if (val === undefined) return match;
    switch (code) {
      case 'd':
        return String(Math.trunc(Number(val) || 0));
      case 'f':
        return String(Number(val) || 0);
      case 'x':
        return (Math.trunc(Number(val) || 0) >>> 0).toString(16);
      case 'X':
        return (Math.trunc(Number(val) || 0) >>> 0).toString(16).toUpperCase();
      case 'c':
        return typeof val === 'number' ? String.fromCharCode(val) : String(val).charAt(0);
      case 's':
      default:
        return String(val);
    }
  });
}

export function transpileHolyCToJS(source) {
  let code = String(source || '');

  // Extract and inline #exe { ... } blocks as immediate calls
  code = code.replace(/#exe\s*\{([\s\S]*?)\}/g, (_m, body) => {
    return `(function(){ ${body} })();`;
  });

  // Strip HolyC #define / #include directives safely
  code = code.replace(/^\s*#(?:include|define|ifdef|ifndef|endif).*$/gm, '');

  // Replace HolyC constants
  code = code.replace(/\bTRUE\b/g, 'true');
  code = code.replace(/\bFALSE\b/g, 'false');
  code = code.replace(/\bNULL\b/g, 'null');

  // Convert HolyC function definitions: U0 Foo(I64 x, U8 *s) { -> function Foo(x, s) {
  const typePattern = '(?:U0|I64|U64|I32|U32|I16|U16|I8|U8|F64|Bool)';
  const fnRegex = new RegExp(
    `\\b${typePattern}\\s*(?:\\*\\s*)?([A-Za-z_][A-Za-z0-9_]*)\\s*\\(([^)]*)\\)\\s*\\{`,
    'g'
  );
  code = code.replace(fnRegex, (_m, fnName, rawParams) => {
    const cleanParams = rawParams
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean)
      .map((p) => {
        const stripped = p.replace(new RegExp(`^${typePattern}\\s*(?:\\*\\s*)?`), '').trim();
        return stripped.split('=')[0].trim();
      })
      .join(', ');
    return `function ${fnName}(${cleanParams}) {`;
  });

  // Convert variable declarations: U8 *name = ...; or I64 x = 5; -> let name = ...;
  const varRegex = new RegExp(
    `\\b${typePattern}\\s*(?:\\*\\s*)?([A-Za-z_][A-Za-z0-9_]*)\\s*(?==|;)`,
    'g'
  );
  code = code.replace(varRegex, (_m, varName) => `let ${varName}`);

  // Strip inline C casts like (I64) or (U8 *)
  const castRegex = new RegExp(`\\(\\s*${typePattern}\\s*(?:\\*\\s*)?\\)`, 'g');
  code = code.replace(castRegex, '');

  // Auto-invoke Main() if defined and not already called outside definition
  const hasMainDef = /\bfunction\s+Main\s*\(/.test(code);
  const hasMainCall = /(^|[^a-zA-Z0-9_])Main\s*\(\s*\)\s*;/.test(
    code.replace(/\bfunction\s+Main\s*\([^)]*\)/g, '')
  );
  if (hasMainDef && !hasMainCall) {
    code += '\nMain();\n';
  }

  return code;
}

export function inspectHolyCSymbols(source) {
  const types = new Set();
  const typeMatches = source.match(/\b(U0|I64|U64|I32|U32|I16|U16|I8|U8|F64|Bool)\b/g) || [];
  for (const t of typeMatches) types.add(t);

  const functions = [];
  const fnMatches =
    source.matchAll(/\b(?:U0|I64|U64|I32|U32|I16|U16|I8|U8|F64|Bool)\s*(?:\*\s*)?([A-Za-z_][A-Za-z0-9_]*)\s*\(/g) || [];
  for (const m of fnMatches) {
    functions.push(m[1]);
  }

  return {
    types: Array.from(types),
    functions,
    hasExeDirective: /#exe\b/.test(source),
    hasMain: functions.includes('Main'),
  };
}

export function runHolyC(source) {
  const outputLines = [];
  const symbols = inspectHolyCSymbols(source);
  const transpiled = transpileHolyCToJS(source);

  const Print = (fmt, ...args) => {
    const text = formatHolyCPrint(fmt, args);
    const parts = text.split(/\r?\n/);
    for (let i = 0; i < parts.length; i++) {
      if (i === parts.length - 1 && parts[i] === '') continue;
      outputLines.push(parts[i]);
    }
  };

  const DocPrint = Print;
  const PutChars = (ch) => {
    outputLines.push(typeof ch === 'number' ? String.fromCharCode(ch) : String(ch));
  };

  try {
    const runner = new Function('Print', 'DocPrint', 'PutChars', transpiled);
    runner(Print, DocPrint, PutChars);
    return {
      ok: true,
      output: outputLines,
      symbols,
      transpiled,
      error: null,
    };
  } catch (err) {
    return {
      ok: false,
      output: outputLines,
      symbols,
      transpiled,
      error: err?.message || String(err),
    };
  }
}
