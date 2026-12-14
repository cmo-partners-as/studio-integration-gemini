// node --test : fake Gemini server.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';

let seen, reply;
const fake = http.createServer((req, res) => {
  let b = ''; req.on('data', (c) => (b += c)); req.on('end', () => {
    seen = { url: req.url, headers: req.headers, body: JSON.parse(b) };
    res.writeHead(reply.status || 200, { 'content-type': 'application/json' });
    res.end(JSON.stringify(reply.body));
  });
});
await new Promise((r) => fake.listen(0, r));
process.env.GEMINI_BASE_URL = `http://127.0.0.1:${fake.address().port}/v1beta`;
process.env.GEMINI_API_KEY = 'test-key';
process.env.SYSTEM_PROMPT = 'Be brief.';
const { chat } = await import('./llm.js');

test('maps roles, system prompt and joins the text parts', async () => {
  reply = { body: { candidates: [{ content: { parts: [{ text: 'Hel' }, { text: 'lo' }] }, finishReason: 'STOP' }], usageMetadata: { totalTokenCount: 7 }, modelVersion: 'gemini-test' } };
  const r = await chat([{ role: 'user', content: 'a' }, { role: 'assistant', content: 'b' }, { role: 'user', content: 'c' }]);
  assert.equal(r.text, 'Hello');
  assert.equal(r.usage.totalTokenCount, 7);
  assert.equal(seen.url, '/v1beta/models/gemini-3.6-flash:generateContent');
  assert.equal(seen.headers['x-goog-api-key'], 'test-key');
  assert.deepEqual(seen.body.contents.map((c) => c.role), ['user', 'model', 'user']);
  assert.equal(seen.body.systemInstruction.parts[0].text, 'Be brief.');
});

test('a blocked prompt becomes a clear error', async () => {
  reply = { body: { promptFeedback: { blockReason: 'SAFETY' } } };
  await assert.rejects(chat([{ role: 'user', content: 'x' }]), /SAFETY/);
});

test('API errors carry the status', async () => {
  reply = { status: 429, body: { error: { message: 'quota' } } };
  await assert.rejects(chat([{ role: 'user', content: 'x' }]), /429: quota/);
});

test.after(() => fake.close());
