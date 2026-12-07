import { createHmac, randomBytes, randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const token = process.env.GIGDOCK_SOLUTION_TOKEN;
if (!token) throw new Error('Set GIGDOCK_SOLUTION_TOKEN before starting.');

const gigDock = new URL(process.env.GIGDOCK_ORIGIN ?? 'http://127.0.0.1:3000');
const loopback = '127.0.0.1';
const port = Number(process.env.PORT ?? 4317);
const localOrigin = `http://${loopback}:${port}`;
if (gigDock.protocol !== 'https:' && !['127.0.0.1', 'localhost', '[::1]'].includes(gigDock.hostname)) {
  throw new Error('Use HTTPS for a remote GigDock origin.');
}

const styles = await readFile(new URL('./styles.css', import.meta.url), 'utf8');
const receiptKey = randomBytes(32);
const currency = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (character) => ({
  '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
})[character]);

function receiptProof(gigId, paymentId) {
  return createHmac('sha256', receiptKey).update(`${gigId}/${paymentId}`).digest('hex');
}

class VisibleError extends Error {
  constructor(status, message, detail) {
    super(message);
    this.status = status;
    this.detail = detail;
  }
}

async function upstream(path, options) {
  let response;
  let body;
  try {
    response = await fetch(new URL(path, gigDock), {
      ...options, redirect: 'error', signal: AbortSignal.timeout(8000),
    });
    body = await response.json();
  } catch {
    throw new VisibleError(502, 'GigDock is unavailable', 'Try again when the GigDock API is reachable.');
  }
  if (response.ok) return body;
  const code = typeof body?.error === 'string' && /^[a-z][a-z0-9_]{0,79}$/.test(body.error)
    ? body.error : undefined;
  const detail = `GigDock returned HTTP ${response.status}${code ? ` (${code})` : ''}.`;
  const messages = {
    401: 'GigDock access is unavailable. The solution token may have expired or been revoked.',
    403: 'GigDock denied access. The token may have been revoked or lack the required scope.',
    404: 'GigDock could not find this assignment.',
    409: 'GigDock rejected this payment request. Check the values before trying again.',
  };
  throw new VisibleError(response.status, messages[response.status] ?? 'GigDock could not complete the request.', detail);
}

async function discover() {
  const { operations } = await upstream('/api/platform/v1');
  if (!Array.isArray(operations)) {
    throw new VisibleError(502, 'GigDock discovery is unavailable', 'The response did not include an operation list.');
  }
  return operations;
}

async function invoke(operations, id, input) {
  const operation = operations.find((entry) => entry.id === id);
  if (!operation?.authentication?.bearerScope || operation.method !== 'POST' ||
      typeof operation.path !== 'string' || !operation.path.startsWith('/') ||
      new URL(operation.path, gigDock).origin !== gigDock.origin) {
    throw new VisibleError(502, 'GigDock capability is unavailable', `The manifest lacks a usable ${id} operation.`);
  }
  const { data } = await upstream(operation.path, {
    method: operation.method,
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify(input),
  });
  return data;
}

function send(response, status, body, type = 'text/html; charset=utf-8') {
  response.writeHead(status, {
    'content-type': type,
    'cache-control': 'no-store',
    'content-security-policy': "default-src 'none'; style-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'same-origin',
  });
  response.end(body);
}

function layout(title, body) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>${escape(title)} · Aperture Ledger</title><link rel="stylesheet" href="/styles.css">
    </head><body><header><a href="/" class="brand"><span aria-hidden="true">◉</span> Aperture Ledger</a>
    <span class="header-note">Powered by GigDock</span></header><main>${body}</main></body></html>`;
}

function assignmentList(records) {
  const rows = records.map(({ work_id, title, start_date, end_date, primary_role_key }) => `
    <li><a href="/assignments/${encodeURIComponent(work_id)}">
      <div><strong>${escape(title)}</strong><span>${escape(primary_role_key?.replace(/_/g, ' ') ?? 'Assignment')}</span></div>
      <div class="date"><span>${escape(start_date ?? end_date ?? 'Date pending')}${start_date && end_date && start_date !== end_date ? ` – ${escape(end_date)}` : ''}</span><span aria-hidden="true">↗</span></div>
    </a></li>`).join('');
  const next = records.length === 100 ? `<a class="next" href="/?after=${encodeURIComponent(records.at(-1).work_id)}">Next page →</a>` : '';
  return layout('Assignments', `<h1>Assignments</h1><p class="intro">Review your booked work and track client payments.</p>
    ${rows ? `<ul class="assignments">${rows}</ul>` : '<p class="panel">No assignments on this page.</p>'}${next}
    <section class="panel"><h2>New assignment</h2>
      <form method="post" action="/assignments">
        <input type="hidden" name="request_key" value="${randomUUID()}">
        <label>Assignment title<input name="title" maxlength="200" required></label>
        <div class="fields"><label>Booked date<input type="date" name="date" required></label>
        <label>Hourly rate (USD)<input type="number" name="hourly_rate" min="0" max="1000000" step="0.01"></label></div>
        <button type="submit">Create assignment</button>
      </form>
    </section>`);
}

function financialsPage(gigId, summary, paymentId, paymentForm = {}) {
  const metrics = [
    ['Gross earned', summary.gross_earned],
    ['Payments received', summary.total_paid],
    ['Outstanding', summary.remaining],
  ].map(([label, amount]) => `<div><dt>${label}</dt><dd>${currency.format(amount)}</dd></div>`).join('');
  return layout('Assignment collections', `<a class="back" href="/">← Assignments</a>
    <h1>Assignment collections</h1><p class="intro">Lifetime totals in USD</p>
    ${paymentId ? `<div role="status" class="success"><strong>Payment recorded</strong>
    <span>Receipt ID ${escape(paymentId)}</span></div>` : ''}
    <dl class="metrics">${metrics}</dl><p class="progress">${escape(summary.received_percent)}% collected</p>
    <section class="panel"><h2>Add or update a work date</h2>
      <form method="post" action="/assignments/${encodeURIComponent(gigId)}/work-date">
        <input type="hidden" name="request_key" value="${randomUUID()}">
        <div class="fields"><label>Work date<input type="date" name="date" required></label>
        <label>Work status<select name="status"><option value="booked">Booked</option>
          <option value="worked">Worked</option><option value="availability_checked">Availability check</option></select></label>
        <label>Hours worked<input type="number" name="hours" min="0" max="24" step="0.25" value="0" required></label></div>
        <button type="submit">Save work date</button>
      </form>
    </section>
    <section class="panel"><h2>Record a payment</h2>
      ${paymentForm.error ? errorNotice(paymentForm.error) : ''}
      <form method="post" action="/assignments/${encodeURIComponent(gigId)}">
        <input type="hidden" name="request_key" value="${escape(paymentForm.key ?? randomUUID())}">
        <div class="fields"><label>Payment date<input type="date" name="pay_date" value="${escape(paymentForm.date ?? new Date().toISOString().slice(0, 10))}" required></label>
        <label>Gross amount (USD)<input type="number" name="gross_pay" value="${escape(paymentForm.amount ?? '')}" min="0.01" step="0.01" inputmode="decimal" required></label></div>
        <label>Notes (optional)<textarea name="notes" rows="3" maxlength="4000">${escape(paymentForm.notes)}</textarea></label>
        <button type="submit">Record payment</button>
      </form>
    </section>`);
}

function errorNotice(error) {
  return `<div class="error" role="alert"><strong>${escape(error.message)}</strong><span>${escape(error.detail)}</span></div>`;
}

async function parseForm(request) {
  let body = '';
  for await (const chunk of request) {
    body += chunk;
    if (body.length > 50_000) throw new VisibleError(413, 'Form is too large.');
  }
  return new URLSearchParams(body);
}

async function parsePayment(request) {
  const params = await parseForm(request);
  return {
    key: params.get('request_key') ?? '',
    date: params.get('pay_date') ?? '',
    amount: params.get('gross_pay') ?? '',
    notes: params.get('notes') ?? '',
  };
}

async function loadSummary(operations, gigId) {
  const [summary] = await invoke(operations, 'get_work_financials', { gig_id: gigId });
  if (!summary) throw new VisibleError(404, 'Assignment financials are unavailable.');
  return summary;
}

async function handle(request, response) {
  if (request.headers.host !== new URL(localOrigin).host) {
    throw new VisibleError(403, 'Open Aperture Ledger on its loopback address.');
  }

  const url = new URL(request.url, localOrigin);
  if (request.method === 'GET' && url.pathname === '/styles.css') {
    return send(response, 200, styles, 'text/css; charset=utf-8');
  }

  if (request.method === 'GET' && url.pathname === '/') {
    const after = url.searchParams.get('after');
    if (after && !uuid.test(after)) throw new VisibleError(400, 'Invalid page cursor.');
    const operations = await discover();
    const records = await invoke(operations, 'list_work', after ? { after } : {});
    return send(response, 200, assignmentList(records));
  }

  const workDateId = url.pathname.match(/^\/assignments\/([^/]+)\/work-date$/)?.[1];
  const creating = url.pathname === '/assignments';
  if (request.method === 'POST' && (creating || workDateId)) {
    if (request.headers.origin !== localOrigin) throw new VisibleError(403, 'Submit the form from Aperture Ledger.');
    if (workDateId && !uuid.test(workDateId)) throw new VisibleError(404, 'Assignment unavailable.');
    const form = await parseForm(request);
    const request_key = form.get('request_key');
    const date = form.get('date');
    if (!uuid.test(request_key ?? '') || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) {
      throw new VisibleError(400, 'Enter a valid work date.');
    }
    const operations = await discover();
    let workId = workDateId;
    if (creating) {
      const title = form.get('title')?.trim();
      const rate = form.get('hourly_rate')?.trim();
      const result = await invoke(operations, 'create_work', {
        request_key, date, title, ...(rate && { hourly_rate: Number(rate) }),
      });
      workId = result?.work_id;
    } else {
      await invoke(operations, 'set_work_date', {
        request_key, date, work_id: workId, status: form.get('status'), hours: Number(form.get('hours')),
      });
    }
    if (!uuid.test(workId ?? '')) throw new VisibleError(502, 'GigDock did not return a valid assignment ID.');
    response.writeHead(303, { location: `/assignments/${workId}`, 'cache-control': 'no-store' });
    return response.end();
  }

  const gigId = url.pathname.match(/^\/assignments\/([^/]+)$/)?.[1];
  if (!gigId || !uuid.test(gigId)) throw new VisibleError(404, 'Page not found.');

  if (request.method === 'GET') {
    const operations = await discover();
    const summary = await loadSummary(operations, gigId);
    const receipt = url.searchParams.get('receipt');
    const verifiedReceipt = uuid.test(receipt ?? '') && url.searchParams.get('proof') === receiptProof(gigId, receipt);
    return send(response, 200, financialsPage(gigId, summary, verifiedReceipt ? receipt : null));
  }

  if (request.method !== 'POST') throw new VisibleError(405, 'Unsupported method.');
  if (request.headers.origin !== localOrigin) throw new VisibleError(403, 'Submit the payment from Aperture Ledger.');

  const form = await parsePayment(request);
  const operations = await discover();
  const amount = Number(form.amount);
  let payment;
  try {
    if (!uuid.test(form.key) || !/^\d{4}-\d{2}-\d{2}$/.test(form.date) ||
        !/^\d+(?:\.\d{1,2})?$/.test(form.amount) || amount <= 0 || !Number.isFinite(amount)) {
      throw new VisibleError(400, 'Enter a payment date and a positive USD amount with up to two decimal places.');
    }
    payment = await invoke(operations, 'record_payment', {
      request_key: form.key, gig_id: gigId, pay_date: form.date, gross_pay: amount,
      ...(form.notes.trim() && { notes: form.notes.trim() }),
    });
  } catch (error) {
    if (!(error instanceof VisibleError) || error.status === 401 || error.status === 403) throw error;
    const summary = await loadSummary(operations, gigId);
    return send(response, error.status, financialsPage(gigId, summary, null, {
      ...form, key: uuid.test(form.key) ? form.key : randomUUID(), error,
    }));
  }

  const receipt = payment?.payment_id;
  if (!uuid.test(receipt ?? '')) throw new VisibleError(502, 'GigDock did not return a valid receipt ID.');
  const confirmation = new URLSearchParams({ receipt, proof: receiptProof(gigId, receipt) });
  response.writeHead(303, {
    location: `/assignments/${encodeURIComponent(gigId)}?${confirmation}`,
    'cache-control': 'no-store',
  });
  response.end();
}

createServer((request, response) => {
  handle(request, response).catch((error) => {
    const display = error instanceof VisibleError ? error : new VisibleError(500, 'Aperture Ledger could not load this page.');
    send(response, display.status, layout('Connection status',
      `<a class="back" href="/">← Assignments</a><h1>Connection status</h1>${errorNotice(display)}`));
  });
}).listen(port, loopback, () => process.stdout.write(`Aperture Ledger is running at ${localOrigin}\n`));
