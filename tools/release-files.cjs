const fs = require('node:fs/promises');
const path = require('node:path');
const { createHash } = require('node:crypto');
const config = require('../package.json');

(async () => {
  const args = process.argv.slice(2);
  const directory = path.resolve(__dirname, '..', args.find(arg => arg !== '--all-platforms') || config.build.directories.output);
  const names = (await fs.readdir(directory)).filter(name => /\.(exe|dmg|zip)$/.test(name)).sort();
  if (!names.length) throw new Error('No release packages found');
  if (args.includes('--all-platforms')) {
    const expected = ['Windows-Setup.exe','Windows.exe','macOS-arm64.dmg','macOS-arm64.zip','macOS-x64.dmg','macOS-x64.zip']
      .map(suffix => 'SnapJoy-' + config.version + '-' + suffix).sort();
    if (JSON.stringify(names) !== JSON.stringify(expected)) throw new Error('Expected exactly six versioned packages: ' + names.join(', '));
  }
  const lines = await Promise.all(names.map(async name => {
    const file = path.join(directory, name);
    if (!(await fs.stat(file)).size) throw new Error('Empty release package: ' + name);
    const hash = createHash('sha256').update(await fs.readFile(file)).digest('hex');
    return hash + '  ' + name;
  }));
  await fs.writeFile(path.join(directory, 'SHA256SUMS.txt'), lines.join('\n') + '\n');
  console.log('Checksums created for ' + names.length + ' packages.');
})().catch(error => { console.error(error); process.exitCode = 1; });
