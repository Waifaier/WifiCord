// Cliente da API. Cada operação que muda algo leva um identificador (opId):
// se a conexão cair no meio, repetir é seguro — o servidor devolve a mesma resposta.
const base = '/api/pingo-life/v2/';
export const opId = () => (crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ (Math.random() * 16) >> c / 4).toString(16)));
const sleep = ms => new Promise(r => setTimeout(r, ms));

export async function call(path, body, { retries = 2 } = {}) {
  for (let attempt = 0; ; attempt++) {
    let response;
    try {
      response = await fetch(base + path, { credentials: 'same-origin', method: body ? 'POST' : 'GET', headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
    } catch {
      if (attempt < retries) { await sleep(500 * (attempt + 1)); continue; }
      throw Object.assign(new Error('Sem conexão. Tente de novo em instantes.'), { offline: true });
    }
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status >= 500 && attempt < retries) { await sleep(500 * (attempt + 1)); continue; }
      throw Object.assign(new Error(data.error || 'Não deu certo. Tente de novo.'), { status: response.status });
    }
    return data;
  }
}
export const api = {
  home: () => call('home'),
  care: (kind, food) => call('care', { kind, opId: opId(), ...(food ? { food } : {}) }),
  buy: (itemId, qty) => call('buy', { opId: opId(), itemId, ...(qty ? { qty } : {}) }),
  equip: (slot, itemId) => call('equip', { slot, itemId }),
  paint: hex => call('paint', { hex }),
  rename: name => call('rename', { name }),
  daily: () => call('daily', { opId: opId() }),
  claim: questId => call('quest/claim', { opId: opId(), questId }),
  runStart: game => call('run/start', { opId: opId(), game }),
  runFinish: (runId, inputs) => call('run/finish', { opId: opId(), runId, inputs }),
  redeem: code => call('redeem', { opId: opId(), code }, { retries: 0 }),
  exchange: coins => call('exchange', { opId: opId(), coins }, { retries: 1 }),
  secretStart: id => call('secret/start', { id }),
  secretComplete: id => call('secret/complete', { opId: opId(), id }),
};
