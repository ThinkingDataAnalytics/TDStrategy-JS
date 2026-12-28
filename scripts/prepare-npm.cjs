const { execFileSync } = require('node:child_process');
const { copyFileSync, mkdirSync, rmSync, writeFileSync } = require('node:fs');
const { basename, join } = require('node:path');
const { version } = require('../package.json');

const args = process.argv.slice(2);
const pack = args[0] === '--pack';
if (pack) args.shift();
if (args.length > 1 || (args.length && args[0] !== 'web')) {
    throw new Error('Strategy npm 目前仅支持 web');
}

const pkg = { ...require('../npm/web.json'), version };
const dir = 'dist/npm/web';
rmSync(dir, { recursive: true, force: true });
mkdirSync(join(dir, 'assets'), { recursive: true });
execFileSync(process.execPath, [require.resolve('rollup/dist/bin/rollup'), '-c', '--silent'], {
    stdio: 'inherit',
    env: { ...process.env, BUILD: 'NPM' }
});

function write(file, content) {
    writeFileSync(join(dir, file), content);
}

for (const file of ['assets/tdstrategy.d.ts', 'README.md', 'LICENSE']) {
    copyFileSync(file, join(dir, file));
}
copyFileSync('src/regenerator-runtime/LICENSE', join(dir, 'THIRD_PARTY_NOTICES.txt'));
const web = { main: basename(pkg.main), module: basename(pkg.module), types: 'index.d.ts' };
write('web/package.json', JSON.stringify(web, null, 2) + '\n');
write('web/index.d.ts', "import TDStrategy = require('../assets/tdstrategy');\nexport = TDStrategy;\n");
write('web/index.d.mts', "import TDStrategy from '../assets/tdstrategy.js';\nexport default TDStrategy;\n");
write('package.json', JSON.stringify(pkg, null, 2) + '\n');
console.log(pkg.name + '@' + version + ' -> ' + dir);
if (pack) execFileSync('npm', ['pack', './' + dir, '--ignore-scripts'], { stdio: 'inherit' });
