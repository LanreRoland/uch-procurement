# Contractor registration module setup

1. Run `database.sql` in the Supabase SQL editor if the base schema is not installed.
2. Run `database/contractor-registration.sql` in the Supabase SQL editor.
3. Configure every variable shown in `.env.example`. `SUPABASE_SERVICE_ROLE_KEY` is server-only and must never use the `NEXT_PUBLIC_` prefix.
4. In Supabase Authentication, set the Site URL and allowed redirect URLs for `/auth/callback` on local, preview, and production domains.
5. Enable email confirmation and use a production SMTP provider before launch.

## Security notes

- Contractor documents live in a private bucket. Administrators receive a signed link valid for 60 seconds.
- File size, declared MIME type, and binary signature are validated server-side. Add malware scanning before accepting production bid documents; signature validation is not antivirus scanning.
- Contractor writes are limited by row-level security to their own draft or correction-required registration.
- The submission state transition is a narrow database function. Contractors cannot approve or decline themselves.
- Procurement notice writes are no longer granted to all authenticated Supabase users.
- Replace the environment-variable admin login with staff SSO and MFA before production procurement operations.
