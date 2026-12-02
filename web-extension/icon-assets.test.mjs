import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const read = path => readFile(new URL(path, import.meta.url));
const sizes = [16, 32, 48, 128];

test('manifest and built browser icons use matching transparent PNG assets', async () => {
  const manifest = JSON.parse(await read('manifest.json'));
  for (const size of sizes) {
    const file = `icons/icon-${size}.png`;
    assert.equal(manifest.icons[String(size)], file);
    assert.equal(manifest.action.default_icon[String(size)], file);
    const png = await read(file);
    assert.deepEqual(png, await read('../dist/web-extension/' + file));
    assert.equal(png.subarray(0, 8).toString('hex'), '89504e470d0a1a0a');
    assert.equal(png.readUInt32BE(16), size);
    assert.equal(png.readUInt32BE(20), size);
    // Indexed PNG transparency uses tRNS; RGBA stores alpha in the pixels.
    let transparent = png[25] === 6;
    for (let offset = 8; offset + 12 <= png.length;) {
      const length = png.readUInt32BE(offset);
      assert.ok(offset + 12 + length <= png.length);
      if (png.toString('ascii', offset + 4, offset + 8) === 'tRNS') {
        transparent ||= png.subarray(offset + 8, offset + 8 + length).some(a => a < 255);
      }
      offset += length + 12;
    }
    assert.ok(transparent, `${file} needs an alpha channel`);
  }
});

test('Windows tray icons are distinct multi-resolution 32-bit ICO files', async () => {
  const variants = await Promise.all(['ready', 'waiting'].map(state => read(`../windows/progress-${state}.ico`)));
  assert.notDeepEqual(variants[0], variants[1]);
  for (const ico of variants) {
    assert.equal(ico.readUInt16LE(0), 0);
    assert.equal(ico.readUInt16LE(2), 1);
    assert.equal(ico.readUInt16LE(4), 5);
    const entries = [];
    for (let i = 0; i < 5; i++) {
      const at = 6 + i * 16, size = ico[at], length = ico.readUInt32LE(at + 8), offset = ico.readUInt32LE(at + 12);
      assert.equal(ico[at + 1], size);
      assert.equal(ico.readUInt16LE(at + 6), 32);
      assert.ok(offset + length <= ico.length);
      assert.equal(ico.readUInt32LE(offset), 40);
      assert.equal(ico.readInt32LE(offset + 4), size);
      assert.equal(ico.readInt32LE(offset + 8), size * 2);
      const alpha = ico.subarray(offset + 40, offset + 40 + size * size * 4).filter((_, index) => index % 4 === 3);
      assert.ok(alpha.some(a => a === 0));
      assert.ok(alpha.some(a => a > 200));
      assert.ok(alpha.some(a => a > 0 && a < 255));
      entries.push(size);
    }
    assert.deepEqual(entries, [16, 24, 32, 48, 64]);
  }
});
