const fs = require('fs');
const path = require('path');

const rendererDir = path.join(__dirname, '..', 'src', 'renderer');
const componentsDir = path.join(rendererDir, 'components');

function fixImports(dir) {
  const files = fs.readdirSync(dir).filter(f => f.endsWith('.js'));

  files.forEach(file => {
    const filePath = path.join(dir, file);
    let content = fs.readFileSync(filePath, 'utf8');

    // Fix import paths to include .js extension
    content = content.replace(/from '(\.\/[^']+)'/g, (match, importPath) => {
      if (importPath.endsWith('.js')) {
        return match;
      }
      return `from '${importPath}.js'`;
    });

    fs.writeFileSync(filePath, content);
    console.log(`Fixed imports in: ${file}`);
  });
}

fixImports(rendererDir);
fixImports(componentsDir);

console.log('Import paths fixed successfully!');
