# Signup email notifications

The existing Supabase Auth confirmation email verifies email/password signups. Once an account is issued (email confirmed, or an OAuth account with a confirmed email is created), a Supabase database trigger calls the `signup-notifications` Edge Function. The function sends an account-issued email to the user and a new-account notice to the configured administrator.

The Resend API key and webhook secret are server-side only. Do not put them in `supabase-config.js` or any browser code.

## Setup

1. In the Supabase SQL Editor, create a webhook secret in Vault. Run this once:

   ```sql
   select vault.create_secret(
     gen_random_uuid()::text || gen_random_uuid()::text,
     'studyflow_signup_webhook_secret',
     'Shared secret for StudyFlow signup notification webhook'
   );
   ```

   Read the generated secret so you can set it as an Edge Function secret:

   ```sql
   select decrypted_secret
   from vault.decrypted_secrets
   where name = 'studyflow_signup_webhook_secret'
   order by created_at desc
   limit 1;
   ```

2. Verify a sender domain in Resend and create an API key with permission to send email.

3. In Supabase **Edge Functions → Secrets**, set:
   - `RESEND_API_KEY`: the Resend API key
   - `EMAIL_FROM`: the verified sender, for example `StudyFlow <studyflow@example.com>`
   - `ADMIN_NOTIFICATION_EMAIL`: the administrator's email address
   - `SIGNUP_WEBHOOK_SECRET`: the Vault secret from step 1

4. Deploy `supabase/functions/signup-notifications/index.ts` with JWT verification disabled. The function verifies the separate shared secret sent by the database trigger:

   ```sh
   supabase functions deploy signup-notifications --project-ref htrnsnfdvmjnqtpmggtf --no-verify-jwt
   ```

5. Run the updated `supabase-schema.sql` in the SQL Editor. This enables `pg_net` and installs the account-issuance trigger. Create the Vault secret first; the trigger intentionally fails clearly if it is missing.

6. In **Authentication → Providers → Email**, enable email confirmations. Update the **Confirm signup** template if desired, keeping its confirmation link (`{{ .ConfirmationURL }}`). Configure custom SMTP in Supabase for production delivery and deliverability.

After setup, verify an email/password signup by clicking the confirmation link. The account-issued email and administrator notice are sent after confirmation; confirmed OAuth registrations trigger the notices when the account is created. Check the Edge Function logs if Resend reports a delivery error.
