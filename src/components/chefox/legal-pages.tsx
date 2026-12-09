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
      { h: "What we collect", p: "Your name, username, email address, package payment details (bKash/Nagad sender number and transaction ID) and the Facebook Pages you choose to connect." },
      { h: "Facebook Pages", p: "Pages connect through Facebook’s official login. We never collect your Facebook password. Page access is stored securely on our servers and used only to automate the Pages you connected." },
      { h: "How we use it", p: "To run your account, verify payments, activate your package and provide automation for your connected Pages." },
      { h: "Sharing", p: "We do not sell your information. It is shared only with the services required to run the platform, such as Meta for Page automation." },
      { h: "Your choices", p: "You can disconnect a Facebook Page or ask us to delete your account at any time through the Contact page." },
    ]} />
  );
}

export function TermsPage() {
  return (
    <Legal kicker="Terms" title="Terms and Conditions" sections={[
      { h: "Your account", p: "You are responsible for keeping your login details safe and for the activity on your account." },
      { h: "Packages and payment", p: "Prices are in BDT. A package activates after Chefox AI verifies your bKash or Nagad payment. Package features and limits are shown on the Pricing page." },
      { h: "Facebook Pages", p: "You may connect only Pages you are authorised to manage, and you must follow Meta’s policies when using automation." },
      { h: "Acceptable use", p: "Do not use Chefox AI for spam, misleading offers or anything illegal. We may suspend accounts that do." },
      { h: "Changes", p: "We may update these terms and our prices; we will show changes on this site before they apply to your next billing period." },
    ]} />
  );
}
