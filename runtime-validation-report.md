# Runtime Validation Report

**Generated**: 2026-12-14T04:22:58-06:00  
**Target**: `C:\Residencia\plataforma-trazabilidad-hdo`

## Summary

| Step | Status | Exit Code | Details |
|---|---|---:|---|
| Startup | PASS | 0 | Existing backend on port 8080 returned HTTP 200 from `/api/auth/csrf`. This process predates the latest security changes and has not been restarted. |
| Backend verification (latest rerun) | PASS | 0 | `mvn clean test` with JDK 25; 142 tests, 0 failures, 0 errors, 0 skipped. Integration tests use H2. |
| Frontend tests (latest rerun) | PASS | 0 | 63 Vitest tests passed across 18 test files. |
| Frontend build | PASS | 0 | `npm run build` completed successfully. |
| Frontend lint | PASS WITH WARNINGS | 0 | `npm run lint` completed with existing warnings. |
| Browser E2E | UNVERIFIED | NOT_RUN | Playwright is installed, but no end-to-end browser flow was executed. |

**Overall**: NEEDS_SIGNOFF — builds and automated backend/frontend tests pass, but real role/terminal authorization, browser journeys, and deployment configuration still need verification.

## Environment and Deployment

- Docker: UNAVAILABLE — Docker daemon did not respond to `docker info`.
- Node.js: AVAILABLE — `v22.15.0`.
- Java: AVAILABLE — JDK `25.0.4`.
- Maven: AVAILABLE — `3.9.9`.
- Playwright: AVAILABLE — Chromium installation completed with exit code 0; browser tests were not run.
- Render configuration: staging service `gho-trazabilidad-staging`, database `gho_staging`, health check `/api/health`.
- Render requires `APP_SECURITY_BOOTSTRAP_KEY` to be configured manually before bootstrapping the first administrator.
- Local application defaults to `gho_pruebas` and `spring.jpa.hibernate.ddl-auto=update`. Do not point deployment at a production database until schema migration and backup procedures are confirmed.
- The already-running backend has connections to `localhost:5432`; its active database/profile was not confirmed. No database contents were queried or changed.

## Changes and Test Evidence

- `GET /api/health` is public for the Render health probe and is covered by an integration test using the real security configuration.
- `GET /api/auth/me` is now permitted through the security filter so its controller can return the intended `401 Unauthorized` for an anonymous session; this is also covered by that integration test. The running backend has not been restarted, so this behavior is verified by tests, not by the active process.
- Backend latest rerun: `mvn clean test` with JDK 25 explicitly configured. Result: exit code 0; 142 passed, 0 failed, 0 errors, 0 skipped.
- Frontend latest rerun: `npm run test` passed 63 tests across 18 test files, `npm run build` passed, and `npm run lint` exited 0 with existing React warnings.
- The existing backend test profile relaxes production authorization. Therefore, its green integration suite does not establish that each real role is restricted to the correct terminal or operations.
- Browser inspection showed the login page and role selector, but did not exercise a complete authenticated workflow. The unauthenticated `/api/auth/me` response was 403 on the older running process; the new expected 401 has not yet been checked against a restarted server.

## Remaining Readiness Checks

| # | Severity | Description |
|---:|---|---|
| 1 | HIGH | Execute and verify the real authorization matrix for Administrador, Coordinador, Auxiliar, Técnico, Jefe, and Gerente, including cross-terminal access. Existing tests use a permissive test security profile for most flows. |
| 2 | HIGH | Run browser E2E journeys for login, role-based navigation, and a core operational flow. Playwright is installed but no browser flow has been run. |
| 3 | HIGH | Confirm staging secrets and operational settings, especially `APP_SECURITY_BOOTSTRAP_KEY`, database connection, backups, and schema migration policy. Current Render configuration is staging, not confirmed production. |
| 4 | MEDIUM | Restart the existing backend only when authorized, then verify the new `/api/health` and anonymous `/api/auth/me` behavior at runtime. |

## Verdict

```yaml
environment:
  docker: UNAVAILABLE — docker info reported that the daemon was not responding
  node: AVAILABLE — v22.15.0
  playwright: AVAILABLE — Chromium installation completed; tests not run
  infra-tier: FALLBACK(H2) — Maven verification passed against H2; Docker is unavailable, so PostgreSQL fidelity is unverified
  browser-tier: UNVERIFIED — Playwright available, but no browser E2E command was executed
startup: PASS — existing backend returned HTTP 200 from GET /api/auth/csrf; latest code changes are not loaded by that process
integration: PASS — exit_code: 0; passed: 142, failed: 0, skipped: 0; H2-backed Maven integration suite; real role matrix remains unverified
e2e: UNVERIFIED — exit_code: NOT_RUN; passed: 0, failed: 0; no authenticated browser flow executed
overall: NEEDS_SIGNOFF — do not treat as production-ready until role/terminal authorization, browser flows, and deployment settings are verified
```
