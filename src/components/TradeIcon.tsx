import React from 'react';
import {
  Flame,
  Hammer,
  HardHat,
  Paintbrush,
  Truck,
  Wrench,
  Zap,
  Axe,
} from 'lucide-react';
import type { TradeCategory } from '../types';

interface TradeIconProps {
  trade: TradeCategory;
  className?: string;
}

export const TradeIcon: React.FC<TradeIconProps> = ({ trade, className = 'h-3.5 w-3.5' }) => {
  switch (trade) {
    case 'mason':
      return <Hammer className={className} />;
    case 'carpenter':
      return <Axe className={className} />;
    case 'electrician':
      return <Zap className={className} />;
    case 'plumber':
      return <Wrench className={className} />;
    case 'painter':
      return <Paintbrush className={className} />;
    case 'welder':
      return <Flame className={className} />;
    case 'loader':
      return <Truck className={className} />;
    case 'helper':
    default:
      return <HardHat className={className} />;
  }
};
