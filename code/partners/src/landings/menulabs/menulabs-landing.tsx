import type { LandingProps } from '../landing-props';
import { JoinDialog } from './join-dialog';
import { JoinStateProvider } from './join-state';
import { LandingFooter } from './landing-footer';
import { LandingHeader } from './landing-header';
import { HeroSection } from './hero-section';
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
        </main>
        <LandingFooter partnerName={partnerName} />
      </div>
      <JoinDialog restaurantAddress={restaurantAddress} />
    </JoinStateProvider>
  );
}
