# AI-01 AI Recovery Report

## 1. Executive Summary
Status: **PASS**

The AI request engine was stabilized around a proven live Gemini model. Gemini text generation was verified live, 91/91 tests pass, and no API key or sensitive transaction content was exposed.

## 2. Initial Audit
- Workspace is not a Git repository.
- SmartProcure-AI source was available and reviewed read-only.
- Gemini key is configured; OpenRouter key is not configured.
- Provider, server, request lifecycle, UI, scan, and test surfaces were inventoried.
- Primary evidence: `gemini-3.8-flash` returned HTTP 503 live; `gemini-2.5-flash` succeeded live.

## 3. SmartProcure-AI Comparison
Relevant patterns adopted in the local implementation include provider fallback, bounded retry/backoff, Gemini/OpenRouter normalization, JSON repair, and vision payload handling. The local implementation also retains stronger server deadlines, logging redaction, image limits, and accounting workflow guards.

## 4. Root Cause Analysis
| Finding | Evidence | Impact | Priority | Resolution |
|---|---|---|---|---|
| Inoperative configured model | Live request to `gemini-3.8-flash` returned 503; live `gemini-2.5-flash` succeeded | Gemini text requests could fail | Critical | Set default Gemini model to `gemini-2.5-flash` |
| Fallback could continue after permanent auth/invalid-request errors | Existing orchestrators caught and tried the next provider broadly | Confusing failures and unnecessary provider calls | High | Restrict fallback to transient/unavailable, network, timeout, rate-limit, and malformed-response classes |
| Duplicate server route block | `analyze-bank` appeared twice in `server.js` | Dead duplicate code and maintenance risk | Medium | Removed unreachable duplicate block |
| Assistant request lacked UI duplicate guard | `ask()` had no `aiAskBusy` guard | Duplicate assistant submissions | Medium | Added `S.aiAskBusy` guard |
| No explicit in-process concurrency limit | Provider calls had no shared concurrency bound | Request contention under concurrent use | High | Added a 3-request concurrent limit |

## 5. Files Changed
- `ai.js`
- `server.js`
- `main.js`
- `.env`
- `.env.example`
- `tests/ai.test.js`
- `tests/bank_ai_import.test.js`

## 6. Stability Improvements
- Gemini default changed to `gemini-2.5-flash`.
- Added three-request concurrent limit.
- Added fallback eligibility based on normalized error class.
- Authentication and invalid-request failures now fail fast and are normalized.
- Added assistant duplicate-operation guard.
- Removed duplicate bank-analysis route block.
- Added AI readiness refresh after authenticated session hydration and AI settings changes.
- Existing AbortController, bounded retry, jitter, deadlines, JSON validation, and secret redaction remain intact.

## 7. Provider Status
- Gemini: live text verification **PASS** using `gemini-2.5-flash`.
- OpenRouter: **BLOCKED**, API key not configured.
- Fallback: unit/integration behavior verified for transient failures; authentication failures do not fall back.

## 8. AI Scan Status
- Scan validation, vision request path, JSON extraction, normalization, and draft-only workflow remain available.
- Live vision using a real scanned receipt was not executed; no test receipt was available.
- Unit and integration scan tests pass.

## 9. Unit Test Results
- 91/91 total tests pass.
- Added coverage for auth failures not triggering provider fallback.

## 10. Integration Test Results
- Gemini/OpenRouter fallback tests pass.
- Timeout, cancellation, malformed response, scan, server, and bank integration tests pass.
- Secret-free logs and API-key redaction tests pass.

## 11. Live Verification
- Live Gemini status: configured.
- Live Gemini text request: success.
- Provider: `gemini`
- Model: `gemini-2.5-flash`
- Result: non-empty text response, no fallback.
- Live vision: **BLOCKED** due to absence of a designated test receipt.
- OpenRouter live request: **BLOCKED** due to missing credential.

## 12. Regression Results
- Full suite: 91 pass, 0 fail.
- Baseline: 90 pass.
- Count changed because one auth-fallback guard test was added.
- No accounting, tax, database, posting, or permission regressions detected.

## 13. Remaining Blockers
- OpenRouter credential not configured.
- Live vision verification needs a real test receipt.
- The workspace has no Git repository, so no Git diff/status verification was possible.

## 14. Final Status
**PASS**
