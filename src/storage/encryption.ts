/**
 * Architectural seam for encrypted local persistence.
 * Production on BYOD would use platform keychains + audited crypto; this PoC stores plaintext in IndexedDB.
 * Swap `encryptForStore` / `decryptFromStore` for Web Crypto + user-derived keys when requirements land.
 */
export const encryption = {
  async encryptForStore(_key: string, plain: string): Promise<string> {
    return plain;
  },
  async decryptFromStore(_key: string, stored: string): Promise<string> {
    return stored;
  },
};
