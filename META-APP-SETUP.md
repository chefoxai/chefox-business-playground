# Meta App setup for Chefox SaaS

Use a **new, separate Meta app** for Chefox SaaS. Do not change the existing `massanger_automation` app callback: it is still used by the legacy GITOS workflow at `hooks.chefoxai.com`. Testing the same Page with both apps active can produce duplicate replies, so start with a separate test Page.

## 1. Configure the app

1. Create a new app in [Meta for Developers](https://developers.facebook.com/apps/).
2. Add the products needed for Facebook Login, Webhooks and Messenger Platform.
3. Set the app's website/app domain to `chefoxai.com`.
4. In App settings → Basic, use these public legal URLs (deploy the Pages site before submitting them):
   - Privacy Policy: `https://chefoxai.com/privacy`
   - Terms of Service: `https://chefoxai.com/terms`
   - User Data Deletion: `https://chefoxai.com/data-deletion`
5. Add this exact Valid OAuth Redirect URI:

   `https://api.chefoxai.com/api/public/facebook/callback`

6. In the app's Webhooks product, select the **Page** object and set the callback URL to:

   `https://api.chefoxai.com/api/public/facebook/webhook`

7. Set the Verify Token to exactly the value stored in `FACEBOOK_VERIFY_TOKEN` in the private API `.env`.
8. In the Page webhook field list, enable `messages` and `messaging_postbacks` (if shown for the selected API version). The API subscribes each connected Page to both fields through its Page `subscribed_apps` edge.

Meta's Page Webhooks guide explains that the app must subscribe to the Page object and the Page must install the app; message webhooks require `pages_messaging`. The Page subscribed-apps API documents the Page-level subscription. See [Webhooks for Pages](https://developers.facebook.com/docs/graph-api/webhooks/getting-started/webhooks-for-pages) and [Page Subscribed Apps](https://developers.facebook.com/docs/graph-api/reference/page/subscribed_apps).

## 2. Permissions and review

The OAuth flow currently requests:

- `pages_show_list` — list the user's Pages and retrieve Page access tokens.
- `pages_read_engagement` — read basic Page metadata needed by the connection flow.
- `pages_manage_metadata` — manage Page webhook subscriptions.
- `pages_messaging` — receive and send Messenger messages.

A person connecting a Page must have the appropriate Page task/access for managing the Page and messaging. App roles can be used for internal development tests. Before allowing unrelated customers to connect their Pages, request the required access levels through Meta App Review and complete any Business Verification requirements shown in the app dashboard. Meta's [Facebook Login overview](https://developers.facebook.com/docs/facebook-login/overview) describes App Review for permissions beyond basic profile/email access.

## 3. Private environment variables

Set these in the local private `.env` only. Do not put any of them in frontend code, GitHub Pages variables, workflow JSON, screenshots or chat messages.

- `FACEBOOK_APP_ID`
- `FACEBOOK_APP_SECRET`
- `FACEBOOK_REDIRECT_URI=https://api.chefoxai.com/api/public/facebook/callback`
- `FACEBOOK_VERIFY_TOKEN`
- `FACEBOOK_TOKEN_ENCRYPTION_KEY` — exactly 64 hexadecimal characters (32 random bytes).
- `N8N_TENANT_WEBHOOK_SECRET` — separate random value of at least 32 characters.

Server-side Graph API calls include Meta's `appsecret_proof` calculated from the app secret and access token. After validating the integration, enable **Require App Secret** in the app's Advanced security settings if it is available for the app.

The API encrypts Page access tokens using AES-256-GCM. Keep a protected backup of the token-encryption key separately from the PostgreSQL backup. If the key is lost, stored Page tokens cannot be decrypted and Pages must be reconnected.

## 4. Test before inviting customers

1. Confirm `https://api.chefoxai.com/health` is reachable and the existing `hooks.chefoxai.com` route still works.
2. Add your own test account to the new Meta app's roles.
3. Use a separate test Facebook Page; do not use GITOS while the legacy GITOS automation is still active.
4. Sign in to Chefox, submit a package payment and have an admin approve it.
5. Connect the test Page from the Account page. Confirm the Page appears and its webhook status says subscribed.
6. Import `automation/n8n/chefox-tenant-messenger.workflow.json` into the private n8n editor. Create an n8n **Header Auth** credential named `Chefox Internal API` with header `x-chefox-internal-key` and the exact `N8N_TENANT_WEBHOOK_SECRET` value; select it on the five internal API HTTP Request nodes. Create another Header Auth credential named `Gemini API` with header `x-goog-api-key` and your Gemini API key; select it on `Generate Structured AI Reply`. Choose a currently supported Gemini model, save and activate the workflow. The workflow JSON contains no real secrets; n8n stores credentials encrypted.
7. Send a test text message to the Page. Confirm the event appears in Messenger activity, the AI reply arrives, and a complete order creates one order and reduces stock once.
8. Retry a failed event from the activity log and confirm it does not create a duplicate order.
9. Only after the end-to-end test passes, prepare the Meta App Review submission and onboarding instructions for external customers.

## 5. Important limits

- The initial workflow supports text messages only. Attachments, voice/image understanding, automated returns and human handover are not implemented.
- Messenger order collection is available only on Business and Premium packages. Starter supports AI product replies, not AI order creation.
- Merchants configure a flat delivery fee and optional free-delivery threshold in Dashboard → Account & integrations. The API calculates fees from saved merchant settings for manual and Messenger orders; AI-generated delivery-fee values are ignored.
- bKash/Nagad package payments are manually reviewed; automatic recurring card billing is not implemented.
