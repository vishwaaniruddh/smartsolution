const fs = require('fs');
const path = require('path');

/**
 * Build an exact exportName -> iconSlug map from lucide-react-native's ESM entry
 * so Metro only bundles the Lucide icons actually imported instead of all 2,180+ icons.
 */
function buildLucideIconMap() {
  const map = new Map();
  try {
    const entryPath = path.join(
      __dirname,
      'node_modules',
      'lucide-react-native',
      'dist',
      'esm',
      'lucide-react-native.mjs'
    );
    if (!fs.existsSync(entryPath)) return map;
    const src = fs.readFileSync(entryPath, 'utf8');
    const lineRe = /^export\s+\{([^}]+)\}\s+from\s+'\.\/icons\/([^']+)\.mjs';/gm;
    let m;
    while ((m = lineRe.exec(src)) !== null) {
      const exportsList = m[1].split(',');
      const slug = m[2];
      for (const item of exportsList) {
        const asMatch = item.trim().match(/^default\s+as\s+([A-Za-z0-9_$]+)$/);
        if (asMatch) {
          map.set(asMatch[1], slug);
        }
      }
    }
  } catch {
    // Fail open: fall back to barrel imports if parsing fails
  }
  return map;
}

const LUCIDE_ICON_MAP = buildLucideIconMap();

function lucideDirectImportsPlugin({ types: t }) {
  return {
    name: 'lucide-react-native-direct-imports',
    visitor: {
      ImportDeclaration(importPath) {
        const node = importPath.node;
        if (node.source.value !== 'lucide-react-native' || node.importKind === 'type') {
          return;
        }
        if (LUCIDE_ICON_MAP.size === 0) return;

        const keptSpecifiers = [];
        const directImports = [];

        for (const spec of node.specifiers) {
          if (spec.type === 'ImportSpecifier' && spec.importKind !== 'type') {
            const importedName =
              spec.imported.type === 'Identifier' ? spec.imported.name : spec.imported.value;
            const slug = LUCIDE_ICON_MAP.get(importedName);
            if (slug) {
              directImports.push(
                t.importDeclaration(
                  [t.importDefaultSpecifier(t.identifier(spec.local.name))],
                  t.stringLiteral(`lucide-react-native/icons/${slug}`)
                )
              );
              continue;
            }
          }
          keptSpecifiers.push(spec);
        }

        if (directImports.length === 0) return;

        const replacements = [...directImports];
        if (keptSpecifiers.length > 0) {
          replacements.push(t.importDeclaration(keptSpecifiers, t.stringLiteral('lucide-react-native')));
        }
        importPath.replaceWithMultiple(replacements);
      },
    },
  };
}

module.exports = function (api) {
  api.cache(true);
  let expoPreset;
  try {
    expoPreset = require.resolve('expo/internal/babel-preset', { paths: [__dirname] });
  } catch {
    expoPreset = require.resolve('babel-preset-expo', {
      paths: [__dirname, path.dirname(require.resolve('expo/package.json'))],
    });
  }

  return {
    presets: [expoPreset],
    plugins: LUCIDE_ICON_MAP.size > 0 ? [lucideDirectImportsPlugin] : [],
  };
};
