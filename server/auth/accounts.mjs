// User account authentication & admin-issued access control (persisted in data/users.json with scrypt hashes).
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { parseEnvFile } from '../marketing/llm.mjs';

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  const parts = String(stored || '').split(':');
  if (parts.length !== 2) return false;
  const [salt, hex] = parts;
  if (!salt || !hex) return false;
  try {
    const derived = crypto.scryptSync(String(password), salt, 64);
    const expected = Buffer.from(hex, 'hex');
    return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function createAccountStore({ rootDir = '', dataDir = '' } = {}) {
  const file = path.join(dataDir || path.join(rootDir || process.cwd(), 'data'), 'users.json');

  const readAll = () => {
    try {
      const raw = fs.readFileSync(file, 'utf8');
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  };

  const writeAll = (list) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(list, null, 2), 'utf8');
    fs.renameSync(tmp, file);
  };

  const ensureInitialized = () => {
    if (fs.existsSync(file)) return;
    const envVars = {
      ...(rootDir ? parseEnvFile(path.join(rootDir, '.env')) : {}),
      ...(rootDir ? parseEnvFile(path.join(rootDir, '.env.local')) : {}),
      ...process.env,
    };
    const adminUser = String(envVars.OFFICE_ADMIN_USER || 'admin').trim().toLowerCase() || 'admin';
    const adminPass = String(envVars.OFFICE_ADMIN_PASS || 'admin123').trim() || 'admin123';
    writeAll([{
      username: adminUser,
      displayName: 'Quản trị viên',
      role: 'admin',
      enabled: true,
      passwordHash: hashPassword(adminPass),
      createdAt: Date.now(),
      updatedAt: Date.now(),
    }]);
  };

  ensureInitialized();

  const pubUser = (u) => ({
    username: u.username,
    displayName: u.displayName || u.username,
    role: u.role === 'admin' ? 'admin' : 'member',
    enabled: u.enabled !== false,
    createdAt: u.createdAt || 0,
    updatedAt: u.updatedAt || 0,
  });

  return {
    getUser: (username) => {
      const key = String(username || '').trim().toLowerCase();
      const u = readAll().find((x) => x.username === key);
      return u ? pubUser(u) : null;
    },
    verifyLogin: (username, password) => {
      const key = String(username || '').trim().toLowerCase();
      if (!key || !password) return null;
      const u = readAll().find((x) => x.username === key);
      if (!u || u.enabled === false) return null;
      return verifyPassword(password, u.passwordHash) ? pubUser(u) : null;
    },
    listUsers: () => readAll().map(pubUser),
    createUser: ({ username = '', displayName = '', password = '', role = 'member' } = {}) => {
      const key = String(username || '').trim().toLowerCase();
      if (!/^[a-z0-9_.-]{3,32}$/.test(key)) {
        return { ok: false, error: 'Tên đăng nhập dài 3–32 ký tự (chữ thường, số, ., _, -).' };
      }
      if (String(password || '').length < 4) {
        return { ok: false, error: 'Mật khẩu tối thiểu 4 ký tự.' };
      }
      const list = readAll();
      if (list.some((x) => x.username === key)) {
        return { ok: false, error: `Tài khoản "${key}" đã tồn tại.` };
      }
      const now = Date.now();
      const entry = {
        username: key,
        displayName: String(displayName || key).trim().slice(0, 60) || key,
        role: role === 'admin' ? 'admin' : 'member',
        enabled: true,
        passwordHash: hashPassword(password),
        createdAt: now,
        updatedAt: now,
      };
      list.push(entry);
      writeAll(list);
      return { ok: true, user: pubUser(entry), users: list.map(pubUser) };
    },
    toggleUser: (username, actorUsername = '') => {
      const key = String(username || '').trim().toLowerCase();
      const list = readAll();
      const idx = list.findIndex((x) => x.username === key);
      if (idx < 0) return { ok: false, error: 'Không tìm thấy tài khoản.' };
      if (key === String(actorUsername || '').toLowerCase()) {
        return { ok: false, error: 'Không thể tự khóa tài khoản đang đăng nhập.' };
      }
      list[idx].enabled = list[idx].enabled === false;
      list[idx].updatedAt = Date.now();
      writeAll(list);
      return { ok: true, user: pubUser(list[idx]), users: list.map(pubUser) };
    },
    resetPassword: (username, newPassword) => {
      const key = String(username || '').trim().toLowerCase();
      if (String(newPassword || '').length < 4) {
        return { ok: false, error: 'Mật khẩu mới tối thiểu 4 ký tự.' };
      }
      const list = readAll();
      const idx = list.findIndex((x) => x.username === key);
      if (idx < 0) return { ok: false, error: 'Không tìm thấy tài khoản.' };
      list[idx].passwordHash = hashPassword(newPassword);
      list[idx].updatedAt = Date.now();
      writeAll(list);
      return { ok: true, users: list.map(pubUser) };
    },
    deleteUser: (username, actorUsername = '') => {
      const key = String(username || '').trim().toLowerCase();
      if (key === String(actorUsername || '').toLowerCase()) {
        return { ok: false, error: 'Không thể tự xóa tài khoản đang đăng nhập.' };
      }
      const list = readAll();
      const next = list.filter((x) => x.username !== key);
      if (next.length === list.length) return { ok: false, error: 'Không tìm thấy tài khoản.' };
      if (!next.some((x) => x.role === 'admin' && x.enabled !== false)) {
        return { ok: false, error: 'Hệ thống phải giữ lại ít nhất 1 tài khoản Quản trị viên đang hoạt động.' };
      }
      writeAll(next);
      return { ok: true, users: next.map(pubUser) };
    },
  };
}
