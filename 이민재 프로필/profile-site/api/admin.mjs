import { Readable } from 'node:stream';
import legacyHandler from './_handler.js';

const MAX_BODY_BYTES = 6 * 1024 * 1024;
const MAX_LOGIN_BYTES = 8 * 1024;

function reject(status, error) {
  return new Response(JSON.stringify({ error }), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    },
  });
}

async function boundedBody(request, limit) {
  const declared = request.headers.get('content-length');
  if (declared && /^\d+$/.test(declared) && Number(declared) > limit) {
    throw Object.assign(new Error('Request body too large.'), { status: 413 });
  }
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel().catch(() => {});
        throw Object.assign(new Error('Request body too large.'), { status: 413 });
      }
      chunks.push(Buffer.from(value));
    }
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks).toString('utf8');
}

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.searchParams.getAll('action').length > 1) {
      return reject(400, 'Duplicate action parameter.');
    }
    // Keep the login URL canonical so path/query based WAF checks and this
    // handler cannot interpret aliases or alternate encodings differently.
    if (url.searchParams.get('action') === 'login' && (url.pathname !== '/api/admin' || url.search !== '?action=login')) {
      return reject(400, 'Non-canonical login URL.');
    }
    if (!['GET', 'HEAD', 'POST'].includes(request.method)) {
      return reject(405, 'Method not allowed.');
    }
    let rawBody = '';
    if (request.method === 'POST') {
      const contentType = request.headers.get('content-type') || '';
      if (!/^application\/json(?:\s*;|$)/i.test(contentType)) {
        return reject(415, 'JSON required.');
      }
      try {
        rawBody = await boundedBody(request, url.searchParams.get('action') === 'login' ? MAX_LOGIN_BYTES : MAX_BODY_BYTES);
      } catch (error) {
        return reject(error.status === 413 ? 413 : 400, error.status === 413 ? 'Request body too large.' : 'Invalid request body.');
      }
    }
    const req = Readable.from(rawBody ? [rawBody] : []);
    req.method = request.method;
    req.query = Object.fromEntries(url.searchParams);
    req.headers = Object.fromEntries(request.headers.entries());
    // The actual request URL is preferred to client-supplied forwarding headers.
    req.requestOrigin = url.origin;

    let responseBody = '';
    const responseHeaders = new Headers();
    const res = {
      statusCode: 200,
      setHeader(name, value) {
        responseHeaders.set(name, value);
      },
      end(value = '') {
        responseBody = String(value);
      },
    };

    await legacyHandler(req, res);
    return new Response(request.method === 'HEAD' ? null : responseBody, {
      status: res.statusCode,
      headers: responseHeaders,
    });
  },
};
