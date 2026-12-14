import { createFileRoute, Link } from "@tanstack/react-router";
import { SiteShell, PageTitle } from "@/components/chefox/site-shell";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/chefox/meta";

export const Route = createFileRoute("/data-deletion")({
  head: () =>
    pageHead(
      "Data Deletion Instructions",
      "Learn how to disconnect Facebook Pages and request deletion of Chefox AI account data.",
      "/data-deletion/",
    ),
  component: DataDeletionPage,
});

function DataDeletionPage() {
  return (
    <SiteShell>
      <PageTitle
        kicker="Your data"
        title="Data Deletion Instructions"
        description="You can disconnect a Facebook Page or request deletion of your Chefox AI account and associated data."
      />
      <div className="site-width max-w-3xl pb-20 grid gap-8 text-sm leading-7 text-muted-foreground">
        <section>
          <h2 className="text-lg font-bold text-foreground mb-2">Disconnect a Facebook Page</h2>
          <p>Sign in to Chefox AI, open My Account, find the connected Facebook Page and choose Disconnect. Chefox AI will remove the stored Page access token and the Page's Messenger activity and conversation records from your workspace. This does not delete the Facebook Page or its messages from Meta.</p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-foreground mb-2">Delete your Chefox account</h2>
          <ol className="list-decimal pl-5 grid gap-2">
            <li>Sign in and open <Link to="/account" className="underline text-foreground">My Account</Link>.</li>
            <li>At the bottom, enter your current Chefox password in the Delete Chefox account section and confirm permanent deletion.</li>
            <li>Chefox removes the account, connected Page credentials and tenant workspace data from the active database. Minimal payment ledger entries are anonymised where needed for accounting.</li>
          </ol>
          <p className="mt-3">You can also request deletion through the <Link to="/contact" className="underline text-foreground">Contact page</Link> if you cannot sign in. We will verify account ownership before processing a manual request.</p>
          <p className="mt-3">Do not include your Facebook password, Page access token, API key or other secret credentials in a support request.</p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-foreground mb-2">Facebook Login data deletion</h2>
          <p>Chefox AI accepts Meta's signed Data Deletion Callback at <code>https://api.chefoxai.com/api/public/facebook/data-deletion</code>. A valid request is matched to the Facebook identity used to connect the account; linked Chefox account data is erased and a confirmation code and status URL are returned to Meta. If no Chefox account is linked to that Facebook identity, the request is recorded as completed without affecting another customer.</p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-foreground mb-2">What happens after verification</h2>
          <p>Chefox AI will review the request, disable the account and delete or anonymise associated personal data from active systems where it is no longer needed. Some records may be retained where required for legal, accounting, security or fraud-prevention purposes. Backup copies may remain until the normal backup rotation expires. We will confirm the outcome using the registered email address.</p>
        </section>
        <section>
          <h2 className="text-lg font-bold text-foreground mb-2">Need help?</h2>
          <p>Submit your request through the Contact page. For information about data collection and sharing, read our <Link to="/privacy" className="underline text-foreground">Privacy Policy</Link>.</p>
          <Button asChild className="mt-4"><Link to="/contact">Contact Chefox AI</Link></Button>
        </section>
      </div>
    </SiteShell>
  );
}
