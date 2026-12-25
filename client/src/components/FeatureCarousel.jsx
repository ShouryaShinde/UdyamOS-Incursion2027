import { HugeiconsIcon } from '@hugeicons/react';
import {
  Invoice01Icon, PackageIcon, TaskDone01Icon, BankIcon, Wallet01Icon, AiChat02Icon,
} from '@hugeicons/core-free-icons';
import Carousel from './ui/Carousel';

const features = [
  [Invoice01Icon, 'Scan a supplier bill', 'Take a photo or paste the bill text. Review the items and quantities before saving.'],
  [PackageIcon, 'See what needs restocking', 'Check which products are running low and record new purchases as they arrive.'],
  [TaskDone01Icon, 'Catch invoice errors', 'Spot duplicate bills and compare prices and quantities with your purchase order.'],
  [BankIcon, 'Check supplier details', 'Review changes to a supplier’s bank account before approving a payment.'],
  [Wallet01Icon, 'Track your weekly budget', 'See how much you’ve spent, what’s reserved and how much you can still spend.'],
  [AiChat02Icon, 'Ask AI about your shop', 'Try asking “Which products are low?” or “Which bills need my review?”'],
].map(([icon, title, description]) => ({
  title, description, icon: <HugeiconsIcon icon={icon} size={36} strokeWidth={1.7} />,
}));

export default function FeatureCarousel() {
  return (
    <Carousel
      label="UdyamOS features"
      items={features}
      baseWidth="100%"
      peek={64}
      radius={20}
      autoplay
      autoplayDelay={4000}
      pauseOnHover
    />
  );
}
