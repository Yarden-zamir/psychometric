// Check the exact local asset set before kitshn uploads site/. Never fetch or publish a bank archive.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const manifest = 'site/banks/manifest.json';
assert(lstatSync('site').isDirectory(), 'Expected a local site directory');
assert(lstatSync('site/banks', { throwIfNoEntry: false })?.isDirectory(),
  'Missing site/banks. Restore the private build or run node tools/build-banks.mjs.');
assert(lstatSync(manifest).isFile(), 'Expected a local bank manifest');
const bytes = readFileSync(manifest);
const review = JSON.parse(readFileSync('tools/text-review.json'));
assert.equal(createHash('sha256').update(bytes).digest('hex'), review.manifestSha256,
  'The bank manifest differs from the reviewed tests. See tools/text-extraction.md.');

const { banks } = JSON.parse(bytes);
const images = banks.flatMap(bank => [...bank.questions, ...bank.contexts]
  .map(item => join('site/banks', bank.id, item.file)));
const page = execFileSync('git', ['ls-files', '-z', 'site', ':!site/banks'], { encoding: 'utf8' })
  .split('\0').filter(Boolean);
const files = readdirSync('site', { recursive: true, withFileTypes: true })
  .filter(entry => !entry.isDirectory()).map(entry => {
    assert(entry.isFile(), 'Site assets must be regular files');
    return join(entry.parentPath, entry.name);
  });
assert.deepEqual(files.sort(), [...page, manifest, ...images].sort(),
  'Missing or unexpected site files. Deploy from a clean checkout.');

// The review covers the manifest. Pin the image bytes too, in manifest order.
const hash = createHash('sha256');
for (const path of images) hash.update(createHash('sha256').update(readFileSync(path)).digest());
const digest = hash.digest('hex');
if (process.argv[2] === '--digest') console.log(digest);
else {
  assert.equal(digest, readFileSync('tools/banks.sha256', 'utf8').trim(), 'The reviewed image set changed');
  console.log(`Verified ${banks.length} NITE sets and ${images.length} images.`);
}
