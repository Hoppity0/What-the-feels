import * as Crypto from 'expo-crypto';

export const random = (n: number) => Crypto.getRandomBytes(n);
export const uuid = () => Crypto.randomUUID();
