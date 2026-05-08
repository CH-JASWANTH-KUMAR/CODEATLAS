import { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "Privacy Policy for CodeAtlas.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-background">
      <div className="container mx-auto max-w-3xl px-4 py-12 sm:py-16">
        <Link
          href="/"
          className="mb-8 inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
          Back to home
        </Link>

        <h1 className="mb-2 text-3xl font-semibold tracking-tight sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="mb-10 text-sm text-muted-foreground">
          Last updated: February 26, 2026
        </p>

        <div className="space-y-8 text-sm leading-relaxed text-muted-foreground">
          <section className="space-y-3">
            <h2 className="text-lg font-medium text-foreground">1. Introduction</h2>
            <p>
              CodeAtlas (&quot;the Service&quot;) is committed to protecting your privacy. This policy explains the information used to provide repository analysis and keep the Service reliable.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-medium text-foreground">2. Information We Collect</h2>
            <p>
              We process public GitHub repository URLs you submit, basic request metadata for rate limiting, and any account information provided by authentication providers if you choose to sign in.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-medium text-foreground">3. How We Use Information</h2>
            <p>
              We use submitted repository information to generate AI-powered architecture, dependency, file-structure, and engineering insights. We use request metadata to prevent abuse and keep the Service available.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-medium text-foreground">4. Repository Code</h2>
            <p>
              Repository code is fetched from GitHub for analysis and processed to produce results. You should only submit repositories you are authorized to analyze.
            </p>
          </section>

          <section className="space-y-3">
            <h2 className="text-lg font-medium text-foreground">5. Third-Party Providers</h2>
            <p>
              Repository metadata and relevant code snippets may be sent to AI providers to generate analysis results. External providers process data under their own terms and privacy policies.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
