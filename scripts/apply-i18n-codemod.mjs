import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const ts = require('../mobile/node_modules/typescript');

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..');
const DRY = process.argv.includes('--dry');

const JSX_DISPLAY_ATTRS = new Set([
  'placeholder',
  'title',
  'label',
  'subtitle',
  'badge',
  'description',
  'emptyText',
  'emptyTitle',
  'aria-label',
  'helperText',
  'confirmText',
  'cancelText',
]);

const SKIP_COND_ATTRS = new Set([
  'className', 'style', 'variant', 'tone', 'color', 'to', 'href', 'src',
  'key', 'id', 'name', 'value', 'type', 'size', 'maxWidth', 'keyboardType',
  'autoCapitalize', 'align', 'animationType', 'behavior', 'autoComplete',
]);

const SKIP_JSX_TAGS = new Set(['style', 'script', 'code', 'pre']);

function decodeHtmlEntities(s) {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&times;/g, '×');
}

function isRealUiString(raw) {
  const t = decodeHtmlEntities(raw).replace(/\s+/g, ' ').trim();
  if (!t || t.length < 2 || t.length > 160) return false;
  if (!/[A-Za-z]{2,}/.test(t)) return false;
  if (/^(https?:|\/|#|@|\.\.?\/|&\w+=)/.test(t)) return false;
  if (/^[a-z0-9_./-]+$/.test(t) && (t.includes('_') || t.includes('-') || t.includes('/'))) return false;
  if (/^(flex|grid|inline-|block|hidden|bg-|text-|p-|px-|py-|m-|mx-|my-|border|rounded|w-|h-|gap-|items-|justify-|shadow-|transition|cursor-|hover:|focus:|dark:|sm:|md:|lg:)/.test(t)) return false;
  if (/^[A-Z0-9_]{2,}$/.test(t) && t.includes('_')) return false;
  if (/^[,.;:)]/.test(t)) return false;
  return true;
}

function walk(dir, exts) {
  let out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name.startsWith('.') || e.name === 'i18n') continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out = out.concat(walk(p, exts));
    else if (exts.some((x) => e.name.endsWith(x))) out.push(p);
  }
  return out;
}

function shouldSkipFile(fullPath) {
  const rel = path.relative(ROOT, fullPath).replace(/\\/g, '/');
  if (rel.startsWith('frontend/src/components/ui/')) return true;
  if (rel.startsWith('frontend/src/context/')) return true;
  if (rel.startsWith('frontend/src/utils/')) return true;
  if (rel === 'frontend/src/main.jsx' || rel === 'frontend/src/App.jsx') return true;
  if (rel === 'frontend/src/components/NotificationContext.jsx') return true;
  if (rel === 'frontend/src/components/LanguageSwitcher.jsx') return true;
  if (rel.endsWith('Context.jsx') || rel.endsWith('Context.tsx')) return true;

  if (rel.startsWith('mobile/src/api/')) return true;
  if (rel.startsWith('mobile/src/utils/')) return true;
  if (rel.startsWith('mobile/src/config/')) return true;
  if (rel.startsWith('mobile/src/constants/')) return true;
  if (rel.startsWith('mobile/src/context/')) return true;
  if (rel.startsWith('mobile/src/components/ui/')) return true;
  if (rel === 'mobile/app/_layout.tsx' || rel === 'mobile/app/+not-found.tsx') return true;
  return false;
}

function collectFiles() {
  return [
    ...walk(path.join(ROOT, 'frontend', 'src', 'features'), ['.js', '.jsx']),
    ...walk(path.join(ROOT, 'frontend', 'src', 'pages'), ['.js', '.jsx']),
    ...walk(path.join(ROOT, 'frontend', 'src', 'components'), ['.js', '.jsx']),
    ...walk(path.join(ROOT, 'mobile', 'src', 'components'), ['.ts', '.tsx']),
    ...walk(path.join(ROOT, 'mobile', 'app'), ['.ts', '.tsx']),
  ].filter((f) => !shouldSkipFile(f));
}

function containsJsx(node) {
  let found = false;
  function check(n) {
    if (found) return;
    if (ts.isJsxElement(n) || ts.isJsxSelfClosingElement(n) || ts.isJsxFragment(n)) {
      found = true;
      return;
    }
    ts.forEachChild(n, check);
  }
  check(node);
  return found;
}

function hasIdentifier(sf, name) {
  let found = false;
  function scan(n) {
    if (found) return;
    if (ts.isIdentifier(n) && n.text === name) {
      found = true;
      return;
    }
    ts.forEachChild(n, scan);
  }
  scan(sf);
  return found;
}

function hasHookOrTranslationParent(node) {
  let cur = node.parent;
  while (cur) {
    if (ts.isCallExpression(cur)) {
      const name = cur.expression.getText();
      if (name === '_t' || name === '_i18nT' || name === 't' || name === 'tr' || name === 'translateStatic') {
        return true;
      }
    }
    cur = cur.parent;
  }
  return false;
}

function processFile(filePath, stats) {
  const code = fs.readFileSync(filePath, 'utf8');
  const isMobile = filePath.replace(/\\/g, '/').includes('/mobile/');
  const kind = filePath.endsWith('.tsx')
    ? ts.ScriptKind.TSX
    : filePath.endsWith('.ts')
      ? ts.ScriptKind.TS
      : ts.ScriptKind.JSX;
  const sf = ts.createSourceFile(filePath, code, ts.ScriptTarget.Latest, true, kind);

  const edits = []; // { start, end, text }
  const tIdent = !hasIdentifier(sf, '_t') ? '_t' : !hasIdentifier(sf, '_tr') ? '_tr' : '_i18nT';
  const staticIdent = !hasIdentifier(sf, 'translateStatic') ? 'translateStatic' : '_i18nStatic';

  // Find top-level component functions that can host useI18n()
  const componentRanges = []; // { start, end, bodyNode, needsReturnWrap, injectPos }

  function registerComponentFn(name, fnNode) {
    if (!fnNode || !fnNode.body) return;
    const isPascal = name && /^[A-Z]/.test(name);
    const hasDefaultExport =
      ts.getCombinedModifierFlags(fnNode) & ts.ModifierFlags.Default ||
      (fnNode.parent && ts.isExportAssignment(fnNode.parent));
    if (!isPascal && !hasDefaultExport) return;
    if (!containsJsx(fnNode.body)) return;

    // Check if component already calls useI18n / useTranslation
    const fnText = code.slice(fnNode.getStart(sf), fnNode.end);
    if (/\buse(I18n|Translation)\s*\(/.test(fnText)) {
      // Track range so we skip injecting a second hook, or find its binding? Actually better: read existing binding!
      const m = fnText.match(/const\s*\{\s*t(?:\s*:\s*([A-Za-z_$][\w$]*))?\s*\}\s*=\s*use(?:I18n|Translation)\(\)/);
      if (m) {
        componentRanges.push({
          start: fnNode.getStart(sf),
          end: fnNode.end,
          existingIdent: m[1] || 't',
          alreadyHasHook: true,
        });
        return;
      }
    }

    if (ts.isBlock(fnNode.body)) {
      // Find first non-comment pos inside '{'
      const openBracePos = fnNode.body.getStart(sf) + 1;
      componentRanges.push({
        start: fnNode.getStart(sf),
        end: fnNode.end,
        injectPos: openBracePos,
        needsReturnWrap: false,
        used: false,
      });
    } else {
      // Concise arrow function `const Foo = () => (...)`
      componentRanges.push({
        start: fnNode.getStart(sf),
        end: fnNode.end,
        bodyStart: fnNode.body.getStart(sf),
        bodyEnd: fnNode.body.end,
        needsReturnWrap: true,
        used: false,
      });
    }
  }

  for (const stmt of sf.statements) {
    if (ts.isFunctionDeclaration(stmt)) {
      registerComponentFn(stmt.name?.text, stmt);
    } else if (ts.isVariableStatement(stmt)) {
      for (const decl of stmt.declarationList.declarations) {
        if (ts.isIdentifier(decl.name) && decl.initializer) {
          let fn = decl.initializer;
          if (ts.isCallExpression(fn) && fn.arguments.length > 0 && ts.isArrowFunction(fn.arguments[0])) {
            // e.g., React.forwardRef(...) or memo(...)
            fn = fn.arguments[0];
          }
          if (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) {
            registerComponentFn(decl.name.text, fn);
          }
        }
      }
    } else if (ts.isExportAssignment(stmt) && stmt.expression) {
      let fn = stmt.expression;
      if (ts.isCallExpression(fn) && fn.arguments.length > 0 && ts.isArrowFunction(fn.arguments[0])) {
        fn = fn.arguments[0];
      }
      if (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) {
        registerComponentFn('DefaultComponent', fn);
      }
    }
  }

  function findEnclosingComponent(pos) {
    // Innermost if nested top-level? Top-level ranges don't overlap.
    return componentRanges.find((r) => pos >= r.start && pos <= r.end) || null;
  }

  let usedStatic = false;
  let usedHookNew = false;

  function resolveFnNameForPos(pos) {
    const comp = findEnclosingComponent(pos);
    if (comp) {
      if (comp.alreadyHasHook) return comp.existingIdent;
      comp.used = true;
      usedHookNew = true;
      return tIdent;
    }
    usedStatic = true;
    return staticIdent;
  }

  function wrapStr(rawDecoded) {
    return JSON.stringify(rawDecoded);
  }

  function visit(node) {
    if (ts.isJsxText(node)) {
      const parentTag =
        node.parent && ts.isJsxElement(node.parent)
          ? node.parent.openingElement.tagName.getText(sf).toLowerCase()
          : '';
      if (SKIP_JSX_TAGS.has(parentTag)) return;

      const full = code.slice(node.getStart(sf), node.end);
      const lead = full.match(/^\s*/)?.[0] || '';
      const trail = full.match(/\s*$/)?.[0] || '';
      const trimmed = full.trim();
      if (!isRealUiString(trimmed)) return;

      // Avoid double-wrapping single stray split fragments that start/end mid-sentence? Still translate standalone core
      const decoded = decodeHtmlEntities(trimmed).replace(/\s+/g, ' ').trim();
      const fnName = resolveFnNameForPos(node.getStart(sf));
      edits.push({
        start: node.getStart(sf),
        end: node.end,
        text: `${lead}{${fnName}(${wrapStr(decoded)})}${trail}`,
      });
      return;
    }

    if (ts.isJsxAttribute(node) && node.initializer && ts.isStringLiteral(node.initializer)) {
      const attrName = node.name.getText(sf);
      if (!JSX_DISPLAY_ATTRS.has(attrName)) return;
      const val = node.initializer.text;
      if (!isRealUiString(val)) return;
      const decoded = decodeHtmlEntities(val).replace(/\s+/g, ' ').trim();
      const fnName = resolveFnNameForPos(node.initializer.getStart(sf));
      edits.push({
        start: node.initializer.getStart(sf),
        end: node.initializer.end,
        text: `{${fnName}(${wrapStr(decoded)})}`,
      });
      return;
    }

    if (ts.isJsxExpression(node) && node.expression && ts.isConditionalExpression(node.expression) && !hasHookOrTranslationParent(node)) {
      const parentAttr = node.parent && ts.isJsxAttribute(node.parent) ? node.parent.name.getText(sf) : null;
      if (parentAttr && SKIP_COND_ATTRS.has(parentAttr)) return;
      const c = node.expression;
      for (const branch of [c.whenTrue, c.whenFalse]) {
        if (ts.isStringLiteral(branch) && isRealUiString(branch.text)) {
          const decoded = decodeHtmlEntities(branch.text).replace(/\s+/g, ' ').trim();
          const fnName = resolveFnNameForPos(branch.getStart(sf));
          edits.push({
            start: branch.getStart(sf),
            end: branch.end,
            text: `${fnName}(${wrapStr(decoded)})`,
          });
        }
      }
      return;
    }

    if (ts.isCallExpression(node) && node.arguments.length > 0 && !hasHookOrTranslationParent(node)) {
      const exprText = node.expression.getText(sf);
      if (/^(notify|confirmAction|Alert\.alert|toast\.(success|error|info|warning)|setError|window\.alert)$/.test(exprText)) {
        for (let i = 0; i < Math.min(2, node.arguments.length); i++) {
          const arg = node.arguments[i];
          if (ts.isStringLiteral(arg) && isRealUiString(arg.text)) {
            const decoded = decodeHtmlEntities(arg.text).replace(/\s+/g, ' ').trim();
            const fnName = resolveFnNameForPos(arg.getStart(sf));
            edits.push({
              start: arg.getStart(sf),
              end: arg.end,
              text: `${fnName}(${wrapStr(decoded)})`,
            });
          }
        }
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sf);

  if (edits.length === 0) return false;

  // Inject hook into used components
  for (const comp of componentRanges) {
    if (!comp.used || comp.alreadyHasHook) continue;
    if (comp.needsReturnWrap) {
      edits.push({
        start: comp.bodyStart,
        end: comp.bodyStart,
        text: `{\n  const { t: ${tIdent} } = useI18n();\n  return `,
      });
      edits.push({
        start: comp.bodyEnd,
        end: comp.bodyEnd,
        text: `;\n}`,
      });
    } else {
      edits.push({
        start: comp.injectPos,
        end: comp.injectPos,
        text: `\n  const { t: ${tIdent} } = useI18n();`,
      });
    }
  }

  // Add import if not already importing useI18n / translateStatic
  const existingImportDecl = sf.statements.find(
    (st) => ts.isImportDeclaration(st) && ts.isStringLiteral(st.moduleSpecifier) && st.moduleSpecifier.text.includes('i18n/I18nContext')
  );

  if (existingImportDecl) {
    if (usedStatic) {
      const importText = existingImportDecl.getText(sf);
      if (!importText.includes('translateStatic')) {
        const named = existingImportDecl.importClause?.namedBindings;
        if (named && ts.isNamedImports(named)) {
          const lastSpec = named.elements[named.elements.length - 1];
          const specStr = staticIdent === 'translateStatic' ? 'translateStatic' : `translateStatic as ${staticIdent}`;
          edits.push({
            start: lastSpec.end,
            end: lastSpec.end,
            text: `, ${specStr}`,
          });
        }
      }
    }
  } else if (usedHookNew || usedStatic) {
    const specifiers = [];
    if (usedHookNew) specifiers.push('useI18n');
    if (usedStatic) {
      specifiers.push(staticIdent === 'translateStatic' ? 'translateStatic' : `translateStatic as ${staticIdent}`);
    }
    const targetCtx = isMobile
      ? path.join(ROOT, 'mobile', 'src', 'i18n', 'I18nContext')
      : path.join(ROOT, 'frontend', 'src', 'i18n', 'I18nContext');
    let relImport = path.relative(path.dirname(filePath), targetCtx).replace(/\\/g, '/');
    if (!relImport.startsWith('.')) relImport = `./${relImport}`;
    const importLine = `import { ${specifiers.join(', ')} } from '${relImport}';`;

    const importStmts = sf.statements.filter((st) => ts.isImportDeclaration(st));
    const insertPos = importStmts.length > 0 ? importStmts[importStmts.length - 1].end : 0;
    edits.push({
      start: insertPos,
      end: insertPos,
      text: insertPos > 0 ? `\n${importLine}` : `${importLine}\n`,
    });
  }

  // Sort edits reverse order so offsets stay exact! (Tie-break: same pos inserts stay stable)
  edits.sort((a, b) => b.start - a.start || b.end - a.end);

  let updated = code;
  for (const e of edits) {
    updated = updated.slice(0, e.start) + e.text + updated.slice(e.end);
  }

  if (updated !== code) {
    stats.modifiedFiles++;
    stats.totalReplacements += edits.length;
    if (!DRY) {
      fs.writeFileSync(filePath, updated, 'utf8');
    }
    return true;
  }
  return false;
}

const files = collectFiles();
const stats = { scanned: files.length, modifiedFiles: 0, totalReplacements: 0 };
const modifiedList = [];
for (const f of files) {
  if (processFile(f, stats)) {
    modifiedList.push(path.relative(ROOT, f));
  }
}
console.log(DRY ? 'DRY RUN' : 'APPLIED', stats);
console.log('Sample modified:', modifiedList.slice(0, 15));
