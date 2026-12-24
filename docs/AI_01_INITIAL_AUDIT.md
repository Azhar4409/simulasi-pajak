# AI-01 Initial Audit

## Workspace
- Workspace: `D:\Dih\Simulasi Pembukuan Pajak`
- Git: not a Git repository; no Git working-tree status was available.
- SmartProcure-AI: available at `d:\Coding\Jawascript\Next JS\smartprocure-AI`.

## Audit Findings

### Provider configuration
- Gemini and OpenRouter provider code exists in `ai.js`.
- Gemini API key is configured in `.env`.
- OpenRouter API key is not configured.
- The configured Gemini model was `gemini-3.8-flash`.
- Live model enumeration found `gemini-3.8-flash`, but direct live generation returned HTTP 503.
- Direct live generation using `gemini-2.5-flash` succeeded.
- The default and environment model were changed to `gemini-2.5-flash`.

### Request lifecycle
- `ai.js` already used `AbortController`, bounded retries, response parsing, provider fallback, and provider-specific timeouts.
- Gemini/OpenRouter calls were separated from UI and routed through a local server where configured.
- UI scan and bank operations had busy guards.
- The assistant operation lacked an explicit `S.aiAskBusy` guard; this was added.
- Concurrent provider requests were not limited in the request engine; a three-request limit was added.
- Authentication and permanent invalid-request errors previously could continue fallback in the orchestrators; fallback is now restricted to transient/provider-response failures.

### Server
- `server.js` had duplicate bank-analysis route blocks. The unreachable duplicate was removed.
- The server enforces JSON content type, origin allow-list, payload limits, rate limits, dotfile blocking, and safe static paths.
- Request deadlines are configured for scan, chat, and bank operations.
- Diagnostic logs are metadata-only and avoid API keys and transaction content.

### Scan nota
- MIME, size, SHA-256, JSON parsing, deterministic normalization, and draft-only workflow are implemented.
- Scan data is not automatically posted.
- Existing tests verify draft/pengajuan and approval workflow separation.

### SmartProcure-AI comparison
- SmartProcure-AI uses Gemini/OpenRouter provider initialization, fallback ordering, bounded exponential-backoff retry, JSON repair, and image/vision request handling.
- The local application already follows these relevant patterns and adds server-side deadlines, redaction, strict UI/workflow guards, and deterministic scan verification.

## Root Cause
The primary evidence-backed root cause is an unstable/unsuccessful live model selection: the previous `gemini-3.8-flash` configuration returned HTTP 503 while `gemini-2.5-flash` returned a successful live response.

No evidence established network/CORS, payload, or UI hang as the primary issue.
