import { normalizeUserRole, UserAccount } from '../types/hse';

const ACCOUNTS_STORAGE_KEY = 'hse_k3_managed_accounts_v1';
const SALT = 'HSE_K3_SMK3_AUTH_V1::';

/** Hash a password with SHA-256 using Web Crypto (with deterministic fallback if unavailable) */
export async function hashPassword(plain: string): Promise<string> {
  const input = `${SALT}${plain}`;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(input);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const bytes = Array.from(new Uint8Array(hashBuffer));
    return `sha256:${bytes.map((b) => b.toString(16).padStart(2, '0')).join('')}`;
  }
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fnv:${(h >>> 0).toString(16)}`;
}

export async function verifyPassword(plain: string, storedHash: string): Promise<boolean> {
  if (!storedHash) return false;
  if (!storedHash.startsWith('sha256:') && !storedHash.startsWith('fnv:')) {
    return plain === storedHash;
  }
  const computed = await hashPassword(plain);
  return computed === storedHash;
}

export async function createDefaultAccounts(): Promise<UserAccount[]> {
  const now = new Date().toISOString();
  const [adminHash, safetyHash, picHash] = await Promise.all([
    hashPassword('admin123'),
    hashPassword('safety123'),
    hashPassword('pic123'),
  ]);

  return [
    {
      Username: 'safety.officer',
      Password_Hash: safetyHash,
      Password_Plain: 'safety123',
      Nama_Lengkap: 'Safety Officer K3',
      Role: 'SAFETY_OFFICER',
      Aktif: true,
      Updated_By: 'SYSTEM',
      Updated_At: now,
    },
    {
      Username: 'pic.apd',
      Password_Hash: picHash,
      Password_Plain: 'pic123',
      Nama_Lengkap: 'PIC Posko APD',
      Role: 'PIC_APD',
      Aktif: true,
      Updated_By: 'SYSTEM',
      Updated_At: now,
    },
    {
      Username: 'admin.it',
      Password_Hash: adminHash,
      Password_Plain: 'admin123',
      Nama_Lengkap: 'Admin K3',
      Role: 'ADMIN_IT_K3',
      Aktif: true,
      Updated_By: 'SYSTEM',
      Updated_At: now,
    },
  ];
}

export async function hydrateStoredAccounts(accounts: UserAccount[]): Promise<UserAccount[]> {
  const [adminHash, safetyHash, picHash, legacyStafHash] = await Promise.all([
    hashPassword('admin123'),
    hashPassword('safety123'),
    hashPassword('pic123'),
    hashPassword('staf123'),
  ]);

  const normalized: UserAccount[] = accounts.map((acc) => {
    const role = normalizeUserRole(acc.Role);
    let plain = acc.Password_Plain;
    if (!plain) {
      if (acc.Password_Hash === adminHash) plain = 'admin123';
      else if (acc.Password_Hash === safetyHash) plain = 'safety123';
      else if (acc.Password_Hash === picHash) plain = 'pic123';
      else if (acc.Password_Hash === legacyStafHash) plain = 'staf123';
      else if (
        acc.Password_Hash &&
        !acc.Password_Hash.startsWith('sha256:') &&
        !acc.Password_Hash.startsWith('fnv:')
      ) {
        plain = acc.Password_Hash;
      }
    }
    return { ...acc, Role: role, Password_Plain: plain };
  });

  // Ensure starter Safety Officer & PIC APD accounts exist when upgrading from earlier builds
  const hasSafety = normalized.some((a) => a.Role === 'SAFETY_OFFICER');
  const hasPic = normalized.some((a) => a.Role === 'PIC_APD');
  const defaults = await createDefaultAccounts();

  if (!hasSafety) {
    const safetyDefault = defaults.find((d) => d.Role === 'SAFETY_OFFICER');
    if (safetyDefault) normalized.unshift(safetyDefault);
  }
  if (!hasPic) {
    const picDefault = defaults.find((d) => d.Role === 'PIC_APD');
    if (picDefault) normalized.splice(1, 0, picDefault);
  }

  return normalized;
}

export function loadStoredAccounts(): UserAccount[] | null {
  try {
    const raw = localStorage.getItem(ACCOUNTS_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UserAccount[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function saveStoredAccounts(accounts: UserAccount[]): void {
  try {
    localStorage.setItem(ACCOUNTS_STORAGE_KEY, JSON.stringify(accounts));
  } catch {
    // ignore storage quota errors
  }
}
