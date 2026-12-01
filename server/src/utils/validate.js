import { httpError } from './http-error.js';

const trim = (value) => (typeof value === 'string' ? value.trim() : value);

export function requireString(value, field, { min = 1, max = 500 } = {}) {
  const parsed = trim(value);
  if (typeof parsed !== 'string' || parsed.length < min) {
    throw httpError(400, `${field} must be at least ${min} character(s)`);
  }
  if (parsed.length > max) {
    throw httpError(400, `${field} must be at most ${max} characters`);
  }
  return parsed;
}

export function optionalString(value, field, { max = 2000 } = {}) {
  if (value === undefined || value === null || value === '') return undefined;
  return requireString(value, field, { min: 1, max });
}

export function enumValue(value, field, allowed) {
  if (!allowed.includes(value)) {
    throw httpError(400, `${field} must be one of: ${allowed.join(', ')}`);
  }
  return value;
}

export function optionalEnum(value, field, allowed) {
  if (value === undefined || value === null || value === '') return undefined;
  return enumValue(value, field, allowed);
}

export function dateValue(value, field, { required = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw httpError(400, `${field} is required`);
    return undefined;
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    throw httpError(400, `${field} must be a valid date`);
  }
  return parsed;
}

export function numberValue(value, field, { min = 0, max = Number.MAX_SAFE_INTEGER, required = false } = {}) {
  if (value === undefined || value === null || value === '') {
    if (required) throw httpError(400, `${field} is required`);
    return undefined;
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < min || parsed > max) {
    throw httpError(400, `${field} must be a number between ${min} and ${max}`);
  }
  return parsed;
}

export function pagination(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
}

export function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}
