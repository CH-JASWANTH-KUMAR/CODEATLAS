import { TierLimits, UserTier } from "@/lib/tiers";

interface FeatureGateProps {
  tier: UserTier;
  feature: keyof TierLimits["features"];
  featureLabel: string;
  icon?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}

export function FeatureGate({ children }: FeatureGateProps) {
  return <>{children}</>;
}
