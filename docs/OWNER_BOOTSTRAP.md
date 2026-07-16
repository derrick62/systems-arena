# Initial Owner Bootstrap

LiveCode Arena creates the first owner through a dedicated, one-time backend
operation. Ordinary signup never grants an administrative role, and the
bootstrap secret must never be placed in frontend variables or browser code.

## Security Model

- Endpoint: `POST /api/auth/bootstrap-owner`
- CLI: `npm run owner:bootstrap -- --api-url <backend-origin>`
- Remote targets must use HTTPS; plain HTTP is accepted only for localhost.
- The CLI prompts for the password and bootstrap token without echoing them.
- The endpoint has a dedicated limit of five attempts per hour per source IP by default.
- MySQL's `livecode_arena_owner_bootstrap` advisory lock serializes attempts.
- The transaction refuses provisioning when any owner already exists.
- The response contains only the new owner's basic identity; it returns no JWT,
  refresh token, password, or bootstrap token.
- Successful provisioning records legal acceptance and a security audit event.

## Generate the Temporary Token

PowerShell:

```powershell
$bytes = New-Object byte[] 32
[System.Security.Cryptography.RandomNumberGenerator]::Fill($bytes)
[Convert]::ToBase64String($bytes)
```

Store the result as `OWNER_BOOTSTRAP_TOKEN` on the backend only. Never use a
`VITE_` prefix, commit it, or pass it as a command-line argument.

## Development

1. Add the generated token to `backend/.env`.
2. Start the backend so it reads the new environment.
3. From another terminal run:

```powershell
cd backend
npm run owner:bootstrap -- --api-url http://localhost:5000
```

4. Enter the desired credentials, confirm legal acceptance, and type the exact
   final confirmation requested by the command.
5. Remove `OWNER_BOOTSTRAP_TOKEN` from `.env` and restart the backend.
6. Log in normally through the frontend.

## Render Free Production

Render Free has no shell or one-off jobs, so the command runs on a trusted local
computer and calls the deployed backend over HTTPS.

1. Add `OWNER_BOOTSTRAP_TOKEN` to the Render backend service environment.
2. Save the environment and wait for the backend to redeploy.
3. Run locally:

```powershell
cd backend
npm run owner:bootstrap -- --api-url https://YOUR-BACKEND.onrender.com
```

4. Confirm the reported target before entering credentials.
5. After success, delete `OWNER_BOOTSTRAP_TOKEN` from Render and redeploy.
6. Log in through the production frontend. Assign all later staff roles from
   Admin; do not reuse bootstrap.

The command connects only to the HTTPS API. Production database credentials
remain inside Render, and the Render backend performs the locked transaction.

## Expected Refusals

| Code | Meaning |
|---|---|
| `OWNER_BOOTSTRAP_INVALID` | Token is missing, different, or unavailable on the backend. |
| `OWNER_BOOTSTRAP_BUSY` | Another bootstrap owns the database lock; retry later. |
| `OWNER_ALREADY_EXISTS` | Initial setup is complete; use Admin role management. |
| `RATE_LIMITED` | Too many attempts were made from the same IP. |
| `VALIDATION_ERROR` | Username, email, password, token, or legal acceptance is invalid. |

If the backend environment was just changed but the token is rejected, verify
the service redeployed. Environment values are read when the backend starts.

## Recovery Rules

Rerunning the command after an ambiguous network failure is safe: the database
owner check prevents duplication. This command is not an owner password-reset or
account-recovery tool. If an owner already exists, use the supported password
recovery flow or a separately audited emergency procedure.
