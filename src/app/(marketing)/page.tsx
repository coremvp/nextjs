import type { Metadata } from "next";

import { Container } from "@/components/container";
import { BillingTeaser } from "@/components/landing/billing-teaser";
import { FaqSection } from "@/components/landing/faq-section";
import { FeaturesSection } from "@/components/landing/features-section";
import { FinalCta } from "@/components/landing/final-cta";
import { HeroSection } from "@/components/landing/hero-section";
import { LatestBlogPosts } from "@/components/landing/latest-blog-posts";
import { LatestChanges } from "@/components/landing/latest-changes";
import { LogoCloud } from "@/components/landing/logo-cloud";
import { ProductShowcases } from "@/components/landing/product-showcases";
import { TeamsTeaser } from "@/components/landing/teams-teaser";
import { WorkflowTeaser } from "@/components/landing/workflow-teaser";
import {
  LandingTechnicalField,
  LandingTechnicalSection,
} from "@/components/landing/technical-grid";
import { isDemoBillingProviderSelectorEnabled } from "@/config/payments";
import { siteConfig } from "@/config/site.config";
import { createPublicMetadata } from "@/lib/seo";

export const metadata: Metadata = createPublicMetadata({
  title: siteConfig.name,
  description: siteConfig.description,
  path: "/",
  absoluteTitle: true,
});

export default function HomePage() {
  return (
    <main className="relative isolate overflow-hidden bg-white text-gray-950">
      <LandingTechnicalField />
      <LandingTechnicalSection>
        <HeroSection />
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <ProductShowcases
          showDemoLinks={isDemoBillingProviderSelectorEnabled()}
        />
      </LandingTechnicalSection>
      {isDemoBillingProviderSelectorEnabled() && (
        <LandingTechnicalSection>
          <BillingTeaser />
        </LandingTechnicalSection>
      )}
      {isDemoBillingProviderSelectorEnabled() && (
        <LandingTechnicalSection>
          <TeamsTeaser />
        </LandingTechnicalSection>
      )}
      {isDemoBillingProviderSelectorEnabled() && (
        <LandingTechnicalSection>
          <WorkflowTeaser />
        </LandingTechnicalSection>
      )}
      <LandingTechnicalSection>
        <Container>
          <LogoCloud />
        </Container>
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <FeaturesSection />
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <LatestBlogPosts />
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <FaqSection />
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <LatestChanges />
      </LandingTechnicalSection>
      <LandingTechnicalSection>
        <FinalCta />
      </LandingTechnicalSection>
    </main>
  );
}
