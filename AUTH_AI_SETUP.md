# KRYPTONIX NEXUS — Authentication and AI

## Vercel environment
- NEXT_PUBLIC_SUPABASE_URL: Supabase project URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY: Supabase publishable/anon key
- GEMINI_API_KEY: server-only Google Gemini API key
- GEMINI_MODEL: optional; defaults to gemini-2.5-flash

Do not put the Gemini key in a NEXT_PUBLIC variable or commit it to Git.

## Supabase Authentication
1. Enable Email provider and email confirmation.
2. Enable Google provider and configure Google OAuth client credentials in Supabase.
3. Add the Supabase callback URL to Google Cloud's authorized redirect URIs.
4. Set Supabase Site URL to the canonical production website.
5. Add the exact production callback URL and required preview callback URLs to Supabase Redirect URLs.
6. Configure SMTP for production email delivery.
7. For PKCE confirmation templates, link to /auth/callback?token_hash={{ .TokenHash }}&type=email with an appropriate type (signup, magiclink, recovery).
8. Test password signup, email confirmation, password login, magic link, Google OAuth and password reset separately.
9. Apple signup is still available only when the Apple provider is configured.

## AI
The copilot calls Google Gemini directly, not OpenRouter. It uses the last 12 client-provided turns. Conversation history is not persisted by this route and is lost on refresh. The route does not access POS records; the assistant must not claim to have live business data. Verify model availability, quota, billing and terms for your Google project.
