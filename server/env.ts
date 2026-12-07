import dotenv from 'dotenv';
import fs from 'fs';
import path from 'path';

const loadedFromDotenv = new Set<string>();

/**
 * Loads variables from project-root .env into process.env.
 * Populates unset/blank keys (and refreshes keys previously loaded from .env)
 * without overwriting non-empty secrets injected by the runtime environment.
 */
export function refreshEnvFromDotenv(): void {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) return;

  try {
    const parsed = dotenv.parse(fs.readFileSync(envPath, 'utf8'));
    for (const [key, rawValue] of Object.entries(parsed)) {
      const value = rawValue.trim();
      const existing = process.env[key];
      const canSet = !existing || existing.trim() === '' || loadedFromDotenv.has(key);
      if (canSet && value !== '') {
        process.env[key] = value;
        loadedFromDotenv.add(key);
      }
    }
  } catch {
    // Ignore transient read errors while .env is being saved
  }
}

refreshEnvFromDotenv();
