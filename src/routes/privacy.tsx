import { createFileRoute, Link } from "@tanstack/react-router";
import { Logo } from "@/components/budget/Logo";

export const Route = createFileRoute("/privacy")({
  head: () => ({ links: [{ rel: "canonical", href: "https://budget.cobbaitconsult.com/privacy" }], meta: [
    { title: "Privacy Policy — COBBA Budget" },
    { name: "description", content: "How COBBA Budget collects, uses, stores, and shares your information." },
    { name: "robots", content: "index, follow" },
  ] }),
  component: PrivacyPolicy,
});

const sections = [
  {
    title: "Information we collect",
    paragraphs: [
      "We collect information you provide when you create an account or use the app, including:",
      "Account information: your email address and authentication details. When you sign in with Google, we receive basic account information such as your account identifier, email address, name, and profile picture, depending on what Google provides.",
      "Budget information: salary amounts, monthly budgets, categories, planned spending, savings allocations, expenses, dates, notes, currency preferences, recurring expense templates, savings goals and contributions, and reminder preferences.",
      "Support information: information you choose to include when contacting us.",
      "Our hosting and authentication providers may also process technical information, such as IP addresses, browser information, request timestamps, and error or security logs.",
      "COBBA Budget does not require your bank login details or payment-card information.",
    ],
  },
  {
    title: "How we use information",
    paragraphs: [
      "We use your information to create and authenticate your account; save and display your budgets across devices; calculate budget totals and spending summaries; send account confirmation and password-reset emails; respond to support requests; and maintain the app, investigate errors, and protect against misuse.",
      "Signing in with Google does not give COBBA Budget access to your Gmail messages, Google Drive files, or contacts. We use Google account information to provide account access.",
    ],
  },
  {
    title: "Browser storage",
    paragraphs: [
      "The app uses browser storage to maintain your sign-in session, remember the destination after sign-in, and record recent activity for the automatic inactivity logout.",
      "These features help the app function. Clearing browser storage may sign you out. COBBA Budget does not use advertising trackers in its current application code.",
      "If you install the app, its service worker caches public icons and an offline notice. Private account pages, budgets, and API responses are not cached by the service worker. Optional browser notifications require your permission and show only while the app is open or when you return after a scheduled reminder time.",
    ],
  },
  {
    title: "Service providers and sharing",
    paragraphs: [
      "We use Supabase for account authentication and database storage; Vercel for website hosting and delivery; Google when you choose Google sign-in and to load website fonts; and our email hosting provider to deliver account-related emails from admin@cobbaitconsult.com.",
      "These providers process information needed to deliver their services under their own terms and privacy policies.",
      "We do not sell your personal information. We may disclose information when required by law or when reasonably necessary to investigate abuse, protect users, or secure the service.",
    ],
  },
  {
    title: "Storage and security",
    paragraphs: [
      "Budget records are associated with your account. The database uses access policies designed to prevent users from accessing another user’s budget records.",
      "We use HTTPS to protect information in transit. Access controls and automatic logout after 10 minutes of inactivity provide additional protection. No online service can guarantee absolute security.",
      "Service providers may process information in countries outside your country of residence.",
    ],
  },
  {
    title: "Retention and deletion",
    paragraphs: [
      "We retain account and budget information while your account remains active and as needed to provide the service.",
      "You can edit or remove budget records, download your account data, and delete your account in the app's account settings. Account deletion requires a recent sign-in and removes your saved budgets, expenses, goals, and preferences. For assistance with accessing, correcting, or deleting your information, email admin@cobbaitconsult.com.",
      "We may ask you to verify account ownership before acting on a request. Some information may remain temporarily in backups or operational logs, or be retained where necessary for legal or security reasons.",
    ],
  },
  {
    title: "Your choices",
    paragraphs: [
      "You can choose email-and-password authentication or Google sign-in. You can also revoke Google access through your Google Account settings. Revoking Google access does not automatically delete information already saved in COBBA Budget.",
      "Depending on applicable law, you may have additional rights concerning your personal information. Contact us to make a request.",
    ],
  },
  {
    title: "Changes to this policy",
    paragraphs: [
      "We may update this policy as the app changes. The current version and its effective date will be published on the website. Where appropriate, we will provide additional notice of significant changes.",
    ],
  },
];

function PrivacyPolicy() {
  return (
    <main className="mx-auto max-w-3xl px-5 py-10 sm:py-16">
      <Logo />
      <article className="mt-10 space-y-8 leading-relaxed">
        <header>
          <h1 className="text-3xl font-semibold sm:text-4xl">Privacy Policy</h1>
          <p className="mt-2 text-sm text-muted-foreground">Effective date: 5 December 2026</p>
        </header>
        <p>COBBA Budget is a personal budgeting app operated by COBBA IT Consult, available at <a className="text-primary underline" href="https://budget.cobbaitconsult.com">budget.cobbaitconsult.com</a>. This policy explains how we collect, use, store, and share information when you use the app.</p>
        <p>For privacy questions or requests, contact <a className="text-primary underline" href="mailto:admin@cobbaitconsult.com">admin@cobbaitconsult.com</a>.</p>
        {sections.map((section) => (
          <section key={section.title}>
            <h2 className="mb-3 text-xl font-semibold">{section.title}</h2>
            <div className="space-y-3 text-muted-foreground">
              {section.paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
            </div>
          </section>
        ))}
        <section>
          <h2 className="mb-3 text-xl font-semibold">Contact</h2>
          <p>COBBA Budget<br />COBBA IT Consult<br /><a className="text-primary underline" href="mailto:admin@cobbaitconsult.com">admin@cobbaitconsult.com</a></p>
        </section>
      </article>
      <nav className="mt-10 border-t pt-6"><Link className="text-primary underline" to="/auth">Back to sign in</Link></nav>
    </main>
  );
}
