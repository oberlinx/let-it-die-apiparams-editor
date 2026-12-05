#!/usr/bin/env node
// Builds the one-file editor (index.html) from src/: every @@INCLUDE(path)@@ is replaced by src/<path>.
// Same scheme as the save editor's build.js. Usage: node build.js [--check]
const fs = require('fs'), path = require('path');
const SRC = path.join(__dirname, 'src'), OUT = path.join(__dirname, 'index.html');
const MARKER = /@@INCLUDE\(([^)]+)\)@@/g;
function expand(text, depth) {
  if (depth > 5) throw new Error('Includes nested too deeply');
  return text.replace(MARKER, (_, rel) => {
    let body = fs.readFileSync(path.join(SRC, rel), 'utf8').replace(/\r\n/g, '\n');
    if (body.endsWith('\n')) body = body.slice(0, -1);
    return expand(body, depth + 1);
  });
}
const html = expand(fs.readFileSync(path.join(SRC, 'index.shell.html'), 'utf8').replace(/\r\n/g, '\n'), 0);
if (process.argv.includes('--check')) {
  const cur = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8').replace(/\r\n/g, '\n') : '';
  if (cur === html) { console.log('index.html is up to date'); process.exit(0); }
  console.error('index.html is out of date: run node build.js'); process.exit(1);
}
fs.writeFileSync(OUT, html);
console.log('Built index.html (' + html.length.toLocaleString() + ' characters)');
