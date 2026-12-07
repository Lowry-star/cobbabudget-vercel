import { createFileRoute, Link } from "@tanstack/react-router";
import { Logo } from "@/components/budget/Logo";

const siteUrl = "https://budget.cobbaitconsult.com";
const pageTitle = "COBBA Budget — Salary Budget Planner";
const pageDescription =
  "Plan your salary, organize monthly spending, track expenses, and make progress toward your savings goals with COBBA Budget.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: pageTitle },
      { name: "description", content: pageDescription },
      { name: "robots", content: "index, follow" },
      { property: "og:site_name", content: "COBBA Budget" },
      { property: "og:title", content: pageTitle },
      { property: "og:description", content: pageDescription },
      { property: "og:url", content: siteUrl },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "twitter:title", content: pageTitle },
      { name: "twitter:description", content: pageDescription },
    ],
    links: [{ rel: "canonical", href: siteUrl }],
  }),
  component: HomePage,
});

function HomePage() {
  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-6">
        <Logo />
        <nav aria-label="Main navigation" className="flex items-center gap-5 text-sm">
          <Link to="/privacy" className="text-muted-foreground hover:text-foreground">
            Privacy
          </Link>
          <Link to="/auth" className="font-medium text-primary hover:underline">
            Sign in
          </Link>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl gap-12 px-5 pb-16 pt-12 sm:pb-24 sm:pt-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
          <div>
            <p className="text-sm font-semibold uppercase tracking-[0.16em] text-primary">
              A clearer plan for your pay
            </p>
            <h1 className="mt-4 max-w-2xl text-4xl font-semibold leading-tight tracking-tight text-foreground sm:text-6xl">
              Give your salary a plan that works for you.
            </h1>
            <p className="mt-6 max-w-xl text-lg leading-8 text-muted-foreground">
              COBBA Budget helps you plan monthly spending, track expenses, and see what remains for
              the things that matter to you.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to="/auth"
                className="inline-flex h-11 items-center justify-center rounded-md bg-primary px-5 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
              >
                Create your budget
              </Link>
              <Link
                to="/auth"
                className="inline-flex h-11 items-center justify-center rounded-md border border-input bg-background px-5 text-sm font-medium text-foreground transition-colors hover:bg-accent"
              >
                Sign in
              </Link>
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Your saved budget is private to your account.
            </p>
          </div>

          <div className="rounded-2xl border bg-card p-6 shadow-sm sm:p-8">
            <p className="text-sm font-medium text-muted-foreground">A simple monthly routine</p>
            <ol className="mt-6 space-y-6">
              <li className="flex gap-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">1</span>
                <div>
                  <h2 className="font-semibold text-foreground">Plan your income</h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    Set a monthly plan and organize your money into useful categories.
                  </p>
                </div>
              </li>
              <li className="flex gap-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">2</span>
                <div>
                  <h2 className="font-semibold text-foreground">Track what you spend</h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    Record expenses as they happen and compare them with your plan.
                  </p>
                </div>
              </li>
              <li className="flex gap-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">3</span>
                <div>
                  <h2 className="font-semibold text-foreground">Keep savings goals visible</h2>
                  <p className="mt-1 text-sm leading-6 text-muted-foreground">
                    Check your progress and make informed choices for the rest of the month.
                  </p>
                </div>
              </li>
            </ol>
          </div>
        </section>

        <section className="border-y bg-secondary/40">
          <div className="mx-auto grid max-w-6xl gap-8 px-5 py-12 sm:grid-cols-3 sm:py-16">
            <div>
              <h2 className="font-semibold text-foreground">A plan you can follow</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Give everyday spending and savings a place in your monthly budget.
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-foreground">A live view of your month</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                See your planned amounts, recorded expenses, and remaining balances together.
              </p>
            </div>
            <div>
              <h2 className="font-semibold text-foreground">Your account, your budget</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">
                Sign in to access your saved budget across your devices.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-col gap-3 px-5 py-8 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
        <p>© {new Date().getFullYear()} COBBA Budget by COBBA IT Consult.</p>
        <div className="flex gap-5">
          <Link to="/privacy" className="underline underline-offset-4 hover:text-foreground">
            Privacy Policy
          </Link>
          <a href="mailto:admin@cobbaitconsult.com" className="underline underline-offset-4 hover:text-foreground">
            Contact
          </a>
        </div>
      </footer>
    </div>
  );
}
