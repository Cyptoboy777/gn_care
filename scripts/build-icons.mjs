// Regenerate assets from the editable vector. Only required when the icon changes.
// Requires Inkscape and ImageMagick, not used during a normal site build.
import {readFileSync, writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
const icon = readFileSync('public/icons/icon.svg', 'utf8');
const mask = icon.replace('rx="18"', 'rx="0"')
  .replace('<g id="sprout">', '<g id="sprout" transform="translate(5.76,5.76) scale(.82)">');
writeFileSync('public/icons/icon-maskable.svg', mask);
for (const [name, size, masked] of [
  ['icon-192', 192], ['icon-512', 512], ['apple-touch-icon',180,true],
  ['icon-maskable-192',192,true], ['icon-maskable-512',512,true]
]) {
  const input = 'public/icons/icon' + (masked ? '-maskable' : '') + '.svg';
  const png = execFileSync('inkscape', [input, '-w', String(size * 2), '-h', String(size * 2), '--export-type=png', '--export-filename=-'], {maxBuffer: 8*1024*1024});
  execFileSync('magick', ['png:-', '-resize', size+'x'+size, '-strip', 'public/icons/'+name+'.png'], {input: png});
}
