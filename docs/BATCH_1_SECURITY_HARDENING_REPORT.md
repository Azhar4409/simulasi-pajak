# Batch 1 — Security Hardening Report

**Workspace:** `D:\Dih\Simulasi Pembukuan Pajak`  
**Mode:** Implementation  
**Date:** 23 December 2026  
**Status:** **PASS**

## Executive summary

Batch 1 closes the three P0 findings without changing the app architecture or accounting calculations. Transaction entry is limited to draft/submission; approval and posting are separately checked permissions on the existing verification action. LK submission now requires `report:submit`. Opening balances now have persisted approval, lock, and reason-required reopen controls, with company-scoped audit history and guards on adapter and core persistence paths.

No database schema migration was needed: the control state is stored in each existing company document. No Batch 2–6 features were started.

## Root causes and fixes

| Finding | Root cause | Fix |
|---|---|---|
| Transaction approval/post bypass | `saveTrx` selected `disetujui` from the UI-only `role().approve` flag; its adapter mapping did not require approve/post. GL import also selected approved status from that flag. | Adapter distinguishes create/update and draft/submit intents. `saveTrx`/scan reject approval intents. Core persistence validates transaction create, update, submit, approve, post, reject, and delete transitions. Verification actions require both `transaction:approve` and `transaction:post`. Authenticated GL imports enter submission, not posting. |
| LK permission mismatch | `lkAjukan` was mapped to `opening-balance:submit`. | Added `report:submit` for the same roles previously allowed to submit LK; mapped and enforced `lkAjukan` against that permission. |
| Opening-balance controls absent | Permissions existed, but there were no authorized control actions or persisted lock checks on saldo mutations. | Added core approve/lock/reopen operations, persisted status and history per company, required a non-empty reopen reason, and guarded field dispatch, action dispatch, company saves, and backup restore. Balance changes invalidate prior approval; reopening returns the balance to draft while retaining lock history. |

## Files changed

- `src/core/permissions.mjs`
- `src/core/legacy-adapter.mjs`
- `src/core/core.mjs`
- `app.js`
- `main.js`
- `pajak.js`
- `tests/core.test.js`
- `BATCH_1_SECURITY_HARDENING_REPORT.md`

## Before and after

| Area | Before | After |
|---|---|---|
| Transaction input | Role flag could make `saveTrx` or GL import post immediately. | Authenticated input and imports create drafts or submissions. The verification action validates approval and posting permissions independently. |
| LK submission | Required opening-balance submit permission. | Requires `report:submit`; opening-balance permissions do not authorize LK submission. |
| Opening balance | Editable without approval/lock/reopen enforcement. | Per-company status progresses draft → approved → locked. Reopen requires a reason, records actor/time/reason and before/after status, preserves prior lock history, and resets approval. |
| Alternate writes | Adapter checks alone could be bypassed through core saves or restore. | Core company saves validate transaction transitions and opening-balance locks; restore preserves control history and rejects locked-balance changes. |

The built-in role assignments were not broadened. Existing director/finance-manager approval and posting permissions remain explicit entries in the matrix; the adapter/core require each permission rather than inferring one from the other or from `role().approve`.

## Added automated tests

`tests/core.test.js` now verifies:

- Draft and submission remain usable without approval/posting permissions; unauthorized approval and save-as-approved are denied.
- Scan submission follows the same adapter intent checks; GL import requires submission and does not receive approval implicitly.
- Approval with `transaction:approve` but without `transaction:post` is denied before its callback runs.
- LK submission succeeds with `report:submit` and fails without it.
- Opening-balance approval and locking work through adapter actions; unauthorized approve/lock/reopen and locked field/action mutations fail.
- Core save and backup restore cannot change a locked balance; another company remains mutable.
- Reopen without a reason fails; valid reopen stores actor, timestamp, reason, before/after status, retains lock history, and permits subsequent changes only with `opening-balance:update`.

## Verification evidence

- Baseline before implementation: **88/88** tests passed.
- Focused core suite after implementation: `node --test tests/core.test.js` — **15/15 passed**.
- Required regression command: `node --test tests/*.test.js` — **90/90 passed**, 0 failed, 0 skipped.
- Existing accounting, tax, scan, bank import, company isolation, backup/restore, and all-route regression tests remained green.

## Remaining findings

No Batch 1 P0 findings remain open. No accounting or tax calculation changes were made. Batch 2–6 work remains out of scope.
