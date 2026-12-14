# Google Gemini API generateContent

A small web service and command line tool that calls the Gemini API with `generateContent` over plain REST. It shows the parts people trip on: Gemini calls the assistant `model`, text lives in `parts`, the system prompt is `systemInstruction`, and a blocked prompt comes back with no answer at all.

Part of the CMO Studio integrations catalog. MIT licensed, no dependencies, Node.js 22 or newer.

## When to use it

You want Gemini (cheap, fast, large context) behind your own endpoint without a Google SDK.

## Setup

1. Get an API key at https://aistudio.google.com.
2. Pick a model from https://aistudio.google.com/docs/models and put it in `GEMINI_MODEL`.
3. Make an `ACCESS_TOKEN`: `openssl rand -base64 32`.

Copy `.env.example` to `.env` and fill it in (never commit `.env`). Node does not read `.env` by itself, so start it like this:

```bash
set -a; source .env; set +a
```

## Run locally

```bash
export GEMINI_API_KEY=...  ACCESS_TOKEN=...
npm start                       # web page and API on http://localhost:8000
npm run chat -- "Say hello"     # same call from the command line
npm test                        # runs against a fake server, needs no key
```

Call the API:

```bash
curl -sS http://localhost:8000/api/chat \
  -H "Authorization: Bearer $ACCESS_TOKEN" -H "Content-Type: application/json" \
  -d '{"prompt":"Say hello in one short sentence","json":false}'
```

`GET /health` answers `{"ok":true,...}` without a token and shows which model is configured. It never shows keys.

## How it works

- `POST https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent` with the key in the `x-goog-api-key` header (not in the URL, so it does not end up in logs).
- Body: `contents` (a list of `{role, parts:[{text}]}` where role is `user` or `model`), optional `systemInstruction`, and `generationConfig` (`maxOutputTokens`, `temperature`, `responseMimeType`).
- Answer: `candidates[0].content.parts[].text` (joined), `finishReason`, and `usageMetadata` with token counts. If the prompt is blocked there is no candidate and `promptFeedback.blockReason` says why; the code turns that into a clear error.
- JSON mode: pass `"json": true` in the request and the model is asked for `application/json`.
- Streaming exists as `:streamGenerateContent`; this example keeps to one answer per request.

## Deploy on CMO Studio

This is a web app with a `cmo-studio.json`, so it can be deployed from its repository with the Deploy button on the template page. Browse the gallery at https://studio.cmopartners.co/templates/ . Set the variables listed below in the project settings, then open the project address and test with the page or with curl.

## For AI agents

- Files to adapt: `llm.js` (the provider call, the only file that talks to the provider), `server.js` (token check, rate limit, body checks), `public/index.html` (test page). `chat.js` is the command line twin.
- Set these variables in CMO Studio with `request_env_values` (the person pastes the values, you never see or type them), then check with `list_env`: `GEMINI_API_KEY` (secret), `GEMINI_MODEL`, `ACCESS_TOKEN` (generated).
- `ACCESS_TOKEN` can be generated for the person at the deploy. Without it the API is closed on purpose.
- Pitfalls:
  - Model names change fast and old ones are retired or rerouted. If a call returns a model error, read the models page and update `GEMINI_MODEL`.
  - The assistant role is `model`, not `assistant`. `llm.js` converts it for you.
  - If answers end early, look at `finish_reason` in the result and raise `MAX_TOKENS`. Read Google's terms for your key type before you send customer data.
  - Keep the key on the server only.

## Docs this example is written from

- generateContent reference (endpoints, request and response fields): https://aistudio.google.com/api-reference/generate-content
- Models list: https://aistudio.google.com/docs/models
- Auth header `x-goog-api-key` and base URL `https://generativelanguage.googleapis.com/v1beta`: https://aistudio.google.com/docs/get-started

## Credit

Built by CMO Partners. **Used in:** [NorTender](https://nortender.no/).
