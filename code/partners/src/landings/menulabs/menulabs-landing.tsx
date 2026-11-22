import type { LandingProps } from '../landing-props';
import { JoinDialog } from './join-dialog';
import { JoinStateProvider } from './join-state';
import { LandingFooter } from './landing-footer';
import { LandingHeader } from './landing-header';
import { AiSection } from './ai-section';
import { HeroSection } from './hero-section';
import { MarketingSection } from './marketing-section';
import { StaffSection } from './staff-section';
import { QrSection } from './qr-section';
import { ComparisonSection } from './comparison-section';
import { StartStepsSection } from './start-steps-section';
import { PricingSection } from './pricing-section';
import { QuestionsSection } from './questions-section';
import { ClosingSection } from './closing-section';
import './menulabs.css';

/**
 * MenuLabs' landing page, the variant `menulabs` (ADR-0030), built as the mock-up agreed
 * on 2026-11-22 (SPEC-0002, FR34).
 */
export function MenulabsLanding({
  partnerName,
  restaurantAddress,
}: LandingProps) {
  return (
    <JoinStateProvider>
      <div id="top" className="menulabs-landing bg-(--paper) text-(--ink)">
        <LandingHeader />
        <main>
          <HeroSection />
          <AiSection />
          <MarketingSection />
          <StaffSection />
          <QrSection />
          <ComparisonSection />
          <StartStepsSection />
          <PricingSection />
          <QuestionsSection />
          <ClosingSection />
        </main>
        <LandingFooter partnerName={partnerName} />
      </div>
      <JoinDialog restaurantAddress={restaurantAddress} />
    </JoinStateProvider>
  );
}
