import { SiteShell, PageTitle } from "./site-shell";

function Legal({ kicker, title, sections }: { kicker: string; title: string; sections: { h: string; p: string }[] }) {
  return (
    <SiteShell>
      <PageTitle kicker={kicker} title={title} description="Last updated: December 2026" />
      <div className="site-width max-w-3xl pb-20 grid gap-8">
        {sections.map((s) => (
          <section key={s.h}>
            <h2 className="text-lg font-bold mb-2">{s.h}</h2>
            <p className="text-muted-foreground leading-7 text-sm">{s.p}</p>
          </section>
        ))}
      </div>
    </SiteShell>
  );
}

export function PrivacyPage() {
  return (
    <Legal kicker="Privacy" title="Privacy Policy" sections={[
      { h: "What we collect", p: "Your name, username, email address, the date and version of the Terms of Service and Privacy Policy you accept at signup, package payment details (bKash/Nagad sender number and transaction ID), connected Facebook Page details, product catalog, order and delivery details, Messenger message text and sender identifiers received by connected Pages, and support request details (name, email, category, subject and message)." },
      { h: "Facebook Pages", p: "Pages connect through Facebook’s official login. We never collect your Facebook password. Page access tokens are encrypted with AES-256-GCM before being stored and are used server-side only for the Pages you authorize. Verified incoming Messenger text and sender identifiers are stored in your workspace activity history. The current Chefox API and database are self-hosted on a machine managed by Chefox; availability depends on that machine, Docker and its network connection. Database records are not individually encrypted at application level, so host access controls and encrypted backups are important." },
      { h: "How we use it", p: "To run your account, verify payments, enforce package limits, manage products and orders, and provide automation for your connected Pages. When the AI workflow is enabled, incoming message text and relevant product information are sent through the configured n8n workflow to Google Gemini to draft a reply. The reply is sent through Meta’s Graph API." },
      { h: "Sharing", p: "We do not sell your information. Data is shared only with services required for the features you enable: Meta for Page messaging; Google Gemini for AI response generation; Resend for account verification and password-recovery emails; and Cloudflare for secure network ingress and delivery. The frontend is hosted on GitHub Pages, while the API, database and n8n workflow are self-hosted by Chefox. Email addresses and one-time verification/reset links are sent to Resend; passwords are never sent to the email provider. Do not use the service to process highly sensitive personal information." },
      { h: "Your choices", p: "You can disconnect a Facebook Page from your Account page; this deletes its stored Page token and its Messenger activity and conversation records from your workspace. A minimal usage ledger containing message IDs and timestamps (not message text or sender identifiers) is retained for the current calendar month to enforce package limits, then pruned on the next webhook after the month changes. You can permanently delete your Chefox account from My Account by confirming your current password. If you cannot sign in, submit a deletion request through the Contact form and we will verify account ownership. Support requests are stored in the Chefox database and visible to administrators; replies are handled manually and are not automatically emailed. We retain account, order and message records while needed to provide the service; a fully automated retention schedule is not yet configured." },
    ]} />
  );
}

export function TermsPage() {
  return (
    <Legal kicker="Terms" title="Terms and Conditions" sections={[
      { h: "Your account", p: "You are responsible for keeping your login details safe and for the activity on your account." },
      { h: "Packages and payment", p: "Prices are in BDT. A package activates after Chefox AI verifies your bKash or Nagad payment. Package features and limits are shown on the Pricing page." },
      { h: "Billing and renewal", p: "Packages are prepaid for the selected monthly or yearly period and do not automatically renew. To continue using paid features, submit a new bKash or Nagad payment for the next period. Access to paid features may be restricted after the current period expires." },
      { h: "Facebook Pages", p: "You may connect only Pages you are authorised to manage, and you must follow Meta’s policies when using automation." },
      { h: "Acceptable use and AI output", p: "Do not use Chefox AI for spam, misleading offers or anything illegal. AI-generated replies can be incomplete or inaccurate; you remain responsible for your product information, prices, stock, delivery promises, customer communications and compliance with Meta policies. Review your automation and disconnect the Page if it behaves unexpectedly. We may suspend accounts that misuse the service." },
      { h: "Changes", p: "We may update these terms and our prices; we will show changes on this site before they apply to your next billing period." },
    ]} />
  );
}
