import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();

const requiredFiles = [
  'firebase.json',
  'firestore.rules',
  'firestore.indexes.json',
  'functions/package.json',
  'functions/src/index.js',
  'functions/scripts/backfill-guest-search-index.js',
  'functions/scripts/seed-admin-user.js',
  'functions/scripts/verify-guest-search-index.js',
];

function assertFileExists(relativePath) {
  const fullPath = path.join(root, relativePath);
  if (!fs.existsSync(fullPath)) {
    throw new Error(`Missing required file: ${relativePath}`);
  }
}

function assertTextIncludes(relativePath, pattern) {
  const fullPath = path.join(root, relativePath);
  const content = fs.readFileSync(fullPath, 'utf8');
  if (!content.includes(pattern)) {
    throw new Error(`Expected ${relativePath} to include: ${pattern}`);
  }
}

function assertJsonScript(relativePath, scriptName) {
  const fullPath = path.join(root, relativePath);
  const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
  if (!parsed.scripts || typeof parsed.scripts[scriptName] !== 'string') {
    throw new Error(`Expected ${relativePath} to define script: ${scriptName}`);
  }
}

for (const file of requiredFiles) {
  assertFileExists(file);
}

assertTextIncludes('firebase.json', '"functions"');
assertTextIncludes('firebase.json', '"hosting"');
assertTextIncludes('functions/src/index.js', 'export const publicGuestSearch');
assertTextIncludes('functions/src/index.js', 'export const publicGuestVerificationSummary');
assertTextIncludes('functions/src/index.js', 'export const submitUnknownSignupRequest');
assertJsonScript('functions/package.json', 'backfill:guest-search-index');
assertJsonScript('functions/package.json', 'verify:guest-search-index');
assertJsonScript('functions/package.json', 'seed:admin-user');
assertTextIncludes('README.md', 'Deployment Runbook');
assertTextIncludes('README.md', 'Pre-launch checklist');
assertTextIncludes('README.md', 'Staging validation');
assertTextIncludes('README.md', 'Production deploy');
assertTextIncludes('README.md', 'Rollback notes');

console.log('Ops smoke check passed.');
