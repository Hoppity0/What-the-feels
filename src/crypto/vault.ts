import { xchacha20poly1305 } from '@noble/ciphers/chacha.js';
import { hkdf } from '@noble/hashes/hkdf.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { base64 } from '@scure/base';
import { entropyToMnemonic, mnemonicToEntropy, validateMnemonic } from '@scure/bip39';
import { wordlist } from '@scure/bip39/wordlists/english.js';

/**
 * Everything the user writes is sealed here before it touches disk or network.
 *
 *   data key (32 random bytes, made on the phone)  -> seals every entry and note
 *   recovery phrase (12 words, 128 bits)           -> seals the data key for backup
 *
 * The server only ever receives sealed text. It never receives the data key in the
 * clear, and never receives the recovery phrase in any form.
 */
export type Random = (length: number) => Uint8Array;

const te = new TextEncoder();
const td = new TextDecoder();
const VERSION = '1';
/** Entries are padded to a multiple of this, so their size says little about them. */
const PAD = 256;

export const newDataKey = (random: Random) => random(32);

export function seal(key: Uint8Array, plain: string, context: string, random: Random): string {
  const body = te.encode(plain);
  const padded = new Uint8Array(Math.ceil((body.length + 4) / PAD) * PAD);
  new DataView(padded.buffer).setUint32(0, body.length);
  padded.set(body, 4);
  return sealBytes(key, padded, context, random);
}

export function open(key: Uint8Array, sealed: string, context: string): string {
  const padded = openBytes(key, sealed, context);
  const length = new DataView(padded.buffer, padded.byteOffset).getUint32(0);
  if (length > padded.length - 4) throw new Error('Damaged data');
  return td.decode(padded.slice(4, 4 + length));
}

function sealBytes(key: Uint8Array, bytes: Uint8Array, context: string, random: Random): string {
  const nonce = random(24);
  const box = xchacha20poly1305(key, nonce, te.encode(context)).encrypt(bytes);
  const joined = new Uint8Array(24 + box.length);
  joined.set(nonce);
  joined.set(box, 24);
  return `${VERSION}.${base64.encode(joined)}`;
}

function openBytes(key: Uint8Array, sealed: string, context: string): Uint8Array {
  const [version, data] = sealed.split('.');
  if (version !== VERSION || !data) throw new Error('Unknown format');
  const joined = base64.decode(data);
  return xchacha20poly1305(key, joined.slice(0, 24), te.encode(context)).decrypt(joined.slice(24));
}

/** The context ties sealed text to its record, so records can't be swapped around. */
export const recordContext = (id: string) => `wtfeels/record/${id}`;

export const newRecoveryPhrase = (random: Random) => entropyToMnemonic(random(16), wordlist);

export const tidyPhrase = (phrase: string) => phrase.normalize('NFKD').toLowerCase().replace(/[^a-z]+/g, ' ').trim();

export const isRecoveryPhrase = (phrase: string) => {
  const p = tidyPhrase(phrase);
  return p.split(' ').length === 12 && validateMnemonic(p, wordlist);
};

const wrappingKey = (phrase: string, userId: string) =>
  hkdf(sha256, mnemonicToEntropy(tidyPhrase(phrase), wordlist), te.encode(userId), te.encode('wtfeels/recovery/v1'), 32);

export const wrapDataKey = (dataKey: Uint8Array, phrase: string, userId: string, random: Random) =>
  sealBytes(wrappingKey(phrase, userId), dataKey, `wtfeels/data-key/${userId}`, random);

export const unwrapDataKey = (wrapped: string, phrase: string, userId: string) =>
  openBytes(wrappingKey(phrase, userId), wrapped, `wtfeels/data-key/${userId}`);

/** A fingerprint that tells two devices whether they hold the same key, without revealing it. */
export const keyId = (dataKey: Uint8Array) =>
  base64.encode(hkdf(sha256, dataKey, undefined, te.encode('wtfeels/key-id/v1'), 12));

export const toBase64 = (b: Uint8Array) => base64.encode(b);
export const fromBase64 = (s: string) => base64.decode(s);
