const crypto = require('crypto');

const SESSION_COOKIE = '__Host-profile_admin';
const SESSION_TTL_SECONDS = 4 * 60 * 60;
const MAX_SECRET_BYTES = 1024;
const ARRAY_KEYS = [
  'youtubeVideos',
  'expertise',
  'publications',
  'onlineCourses',
  'lectures',
  'awards',
  'activities',
  'press',
];
const ID_KEYS = ARRAY_KEYS.filter((key) => key !== 'expertise');
const OPTIONAL_ID_KEYS = ['featuredProofs'];

function parseCookies(req) {
  const cookies = Object.create(null);
  for (const part of String(req.headers.cookie || '').split(';')) {
    const index = part.indexOf('=');
    if (index < 1) continue;
    const name = part.slice(0, index).trim();
    if (name === SESSION_COOKIE && Object.hasOwn(cookies, name)) return Object.create(null);
    try {
      cookies[name] = decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      if (name === SESSION_COOKIE) return Object.create(null);
    }
  }
  return cookies;
}

function base64Url(value) {
  return Buffer.from(value).toString('base64url');
}

function sign(value, secret) {
  return crypto.createHmac('sha256', secret).update(value).digest('base64url');
}

function makeSession(secret) {
  const payload = base64Url(JSON.stringify({
    exp: Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS,
    csrf: crypto.randomBytes(24).toString('base64url'),
  }));
  return `${payload}.${sign(payload, secret)}`;
}

function verifySession(req, secret) {
  const token = parseCookies(req)[SESSION_COOKIE];
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2 || !parts.every((part) => /^[A-Za-z0-9_-]+$/.test(part))) return null;
  const [payload, signature] = parts;
  const expected = sign(payload, secret);
  const givenBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (givenBuffer.length !== expectedBuffer.length || !crypto.timingSafeEqual(givenBuffer, expectedBuffer)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    return Number.isSafeInteger(data.exp) && data.exp > Math.floor(Date.now() / 1000)
      && typeof data.csrf === 'string' && /^[A-Za-z0-9_-]{32}$/.test(data.csrf) ? data : null;
  } catch {
    return null;
  }
}

function safeEqual(a, b) {
  const leftValue = Buffer.from(String(a));
  const rightValue = Buffer.from(String(b));
  if (leftValue.length > MAX_SECRET_BYTES || rightValue.length > MAX_SECRET_BYTES) return false;
  const left = Buffer.alloc(MAX_SECRET_BYTES);
  const right = Buffer.alloc(MAX_SECRET_BYTES);
  leftValue.copy(left);
  rightValue.copy(right);
  return crypto.timingSafeEqual(left, right) && leftValue.length === rightValue.length;
}

function validateData(data) {
  const errors = [];
  if (!data || typeof data !== 'object' || Array.isArray(data)) return ['최상위 데이터는 객체여야 합니다.'];
  if (!data.personal || typeof data.personal !== 'object' || Array.isArray(data.personal)) errors.push('personal 데이터가 필요합니다.');
  for (const key of ARRAY_KEYS) {
    if (!Array.isArray(data[key])) errors.push(`${key}는 배열이어야 합니다.`);
  }
  if (data.featuredProofs !== undefined && !Array.isArray(data.featuredProofs)) {
    errors.push('featuredProofs는 배열이어야 합니다.');
  }
  for (const key of [...ID_KEYS, ...OPTIONAL_ID_KEYS]) {
    if (!Array.isArray(data[key])) continue;
    const ids = new Set();
    data[key].forEach((item, index) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        errors.push(`${key}[${index}] 항목이 잘못되었습니다.`);
        return;
      }
      if (!item.id || typeof item.id !== 'string') errors.push(`${key}[${index}]에 id가 필요합니다.`);
      else if (ids.has(item.id)) errors.push(`${key}에 중복 id(${item.id})가 있습니다.`);
      else ids.add(item.id);
    });
  }
  if (data.lectureCuration !== undefined) {
    const curation = data.lectureCuration;
    const lectureIds = new Set(Array.isArray(data.lectures) ? data.lectures.map((item) => item?.id) : []);
    const validList = (value) => Array.isArray(value) && value.every((id) => typeof id === "string" && lectureIds.has(id));
    if (!curation || typeof curation !== "object" || Array.isArray(curation) ||
        typeof curation.label !== "string" || !validList(curation.highlights) || !validList(curation.hidden) ||
        new Set(curation.highlights).size !== curation.highlights.length ||
        new Set(curation.hidden).size !== curation.hidden.length || curation.highlights.length > 5) {
      errors.push("lectureCuration 데이터가 잘못되었습니다.");
    }
  }
  if (JSON.stringify(data).includes("data:image/")) {
    errors.push("붙여넣은 이미지는 저장 전에 이미지 업로드를 완료해야 합니다.");
  }
  return errors.slice(0, 20);
}

function deletionSummary(before, after) {
  return [...ARRAY_KEYS, ...OPTIONAL_ID_KEYS]
    .filter((key) => Array.isArray(before[key]) && Array.isArray(after[key]) && after[key].length < before[key].length)
    .map((key) => ({ key, before: before[key].length, after: after[key].length }));
}

module.exports = {
  ARRAY_KEYS,
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  deletionSummary,
  makeSession,
  safeEqual,
  validateData,
  verifySession,
};
