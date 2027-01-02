import { createFileRoute, Link } from "@tanstack/react-router";

export const Route = createFileRoute("/privacy")({ component: Privacy });

const SECTIONS = [
  ["What is kept", "Your name, contact details if given, contributions, loans, payments, notes added by the fund owner, and your private sign-in code."],
  ["Why", "Only to run the Best Duo Sinking Fund: tracking what was saved, lent and repaid."],
  ["Who can see it", "The fund owner (admin) sees all records. Members and borrowers see their own, and members also see borrowers they referred."],
  ["Services used", "The app and its database are hosted through Lovable. When the owner asks the AI helper a question, names and loan figures are sent to an AI service to answer it."],
  ["Cookies and storage", "One sign-in cookie keeps you logged in. Your browser also remembers your theme and which notifications you opened. There are no ads."],
  ["Your choices", "Under the Data Privacy Act of 2012 you may ask the fund owner to show, correct or delete your information. Some financial records may need to be kept while money is still owed."],
];

function Privacy() {
  return (
    <main className="mx-auto max-w-2xl space-y-5 px-4 py-10">
      <h1 className="text-2xl font-bold">Privacy notice</h1>
      {SECTIONS.map(([title, text]) => (
        <section key={title}>
          <h2 className="font-semibold">{title}</h2>
          <p className="text-sm text-muted-foreground">{text}</p>
        </section>
      ))}
      <Link to="/auth" className="inline-flex min-h-11 items-center text-primary underline">Back to sign in</Link>
    </main>
  );
}
