import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { initializeTestEnvironment } from '@firebase/rules-unit-testing';

const testsDir = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(testsDir, '..');
const firestoreRulesPath = path.join(repoRoot, 'firestore.rules');

const defaultProjectId = 'demo-tinds-rsvp';
const defaultFirestoreHost = '127.0.0.1';
const defaultFirestorePort = 8088;

function parseHostAndPort(hostValue, portValue, fallbackHost, fallbackPort) {
  const hostText = String(hostValue ?? '').trim();
  const portText = String(portValue ?? '').trim();

  if (hostText.includes(':')) {
    const [host, maybePort] = hostText.split(':', 2);
    return {
      host: host || fallbackHost,
      port: Number(maybePort || portText || fallbackPort),
    };
  }

  return {
    host: hostText || fallbackHost,
    port: Number(portText || fallbackPort),
  };
}

export function getFirestoreEmulatorConfig() {
  const standardHost = process.env.FIRESTORE_EMULATOR_HOST;
  if (standardHost) {
    return parseHostAndPort(
      standardHost,
      process.env.FIRESTORE_EMULATOR_PORT,
      defaultFirestoreHost,
      defaultFirestorePort
    );
  }

  return parseHostAndPort(
    process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_HOST,
    process.env.NEXT_PUBLIC_FIRESTORE_EMULATOR_PORT,
    defaultFirestoreHost,
    defaultFirestorePort
  );
}

export async function createRulesTestEnvironment() {
  const { host, port } = getFirestoreEmulatorConfig();
  const rules = fs.readFileSync(firestoreRulesPath, 'utf8');

  return initializeTestEnvironment({
    projectId: process.env.GCLOUD_PROJECT || defaultProjectId,
    firestore: {
      host,
      port,
      rules,
    },
  });
}