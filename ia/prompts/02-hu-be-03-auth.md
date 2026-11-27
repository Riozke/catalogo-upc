# 02 — HU-BE-03 auth intake (verify the card, answer open questions)

Prompts by the developer, verbatim, in order.

## Prompt 1

Let's continue with the next card which is HU-BE-03.md if I'm not wrong, verify and start if it's that correct.

## Prompt 2

Remember to log this prompts in the ia folder

## Prompt 3

Let's start with the questions

## Prompt 4

Option A: POST /auth/login only.

We should prioritize security over literal compliance with an insecure API contract. Credentials must never be passed through URL query parameters because they can be exposed in server logs, browser history, and proxy logs.

Document the deviation from the PDF requirement and explain why POST with a JSON body is the chosen implementation. The frontend must use POST exclusively.

## Prompt 5

Option A.

JWT_SECRET must be stored exclusively in the API's environment variables and must never be exposed to the frontend or included in any NEXT_PUBLIC_* variable.

The API must be solely responsible for signing and validating JWTs. The frontend should only receive the generated token and include it in subsequent requests, without sending X-Jwt-Secret.

Please document this deviation from the PDF and account for the corresponding frontend changes in HU-FE-03.

## Prompt 6

Option A: 1 hour by default (`JWT_EXPIRES_IN=1h`).

JWTs must expire to limit the exposure window if a token is compromised. When a token expires, the frontend should handle the 401 response, clear the current session, and redirect the user to the login page.

Keep the expiration configurable through the environment variable so we can adjust it later without changing the implementation.

Refresh tokens are out of scope for the initial implementation.

## Prompt 7

Option A: bcrypt hashes with a password reset CLI command.

Passwords must never be stored in plaintext or reversibly encrypted. Support should be able to restore account access by setting a new password, not by retrieving the previous one.

Implement npm run user:reset-password -w api -- --username ... --password ..., ensuring the new password is hashed with bcrypt before updating the database.

This keeps the implementation consistent with HU-BE-01 and avoids unnecessary schema changes. Please document this deviation from the PDF's password-readability requirement.

## Prompt 8

Option A: Use the same generic error message for both cases: "Invalid username or password".

The API must not reveal whether a username exists or whether the password is incorrect. This prevents user enumeration and makes it harder for attackers to identify valid accounts.

Additionally, perform a dummy bcrypt comparison when the username does not exist to reduce response-time differences between both scenarios.

Please document this deviation from the PDF and ensure the frontend handles the generic 401 response appropriately.

## Prompt 9

Option C: Use a comma-separated WEB_ORIGINS environment variable.

The API should only allow explicitly configured origins rather than accepting requests from any origin. Supporting multiple origins provides flexibility for local development, evaluation, and deployment without compromising the default security posture.

For example:

WEB_ORIGINS=http://localhost:3001,https://app.example.com

Parse the variable into a list of allowed origins, trimming whitespace and ignoring empty entries. Please document the configuration in .env.example and the README.

Keep JWT authentication as the actual access-control mechanism; CORS is an additional browser-side restriction, not a replacement for authentication.

## Prompt 10

Option A: Use an opaque, case-insensitive username without email format validation.

The login identifier should only be required to be a non-empty string. We should not tie the authentication logic to email formatting, even though the initial seeded users use email addresses.

Normalize usernames to lowercase before storing and looking them up. This ensures that different capitalization refers to the same account and prevents case-based duplicates.

Please verify HU-BE-01's existing username storage and add any necessary normalization or migration if needed. Keep the login field named username as specified in the PDF.

## Prompt 11

Yes, do the spec rewrite and show me the diff

## Prompt 12

I accepted the spec, run the intake and start F35

## Prompt 13

Start with F30

## Prompt 14

Start with the F31

## Prompt 15

Start with f36

## Prompt 16

Yes, continue with F34, them open a new PR in the remote repository pointing to main branch

## Prompt 17

Yes, create a card for this issue: Open items
- api/test/app.e2e-spec.ts still fails on main. It needs a TD card, so say if you want me to create one.
