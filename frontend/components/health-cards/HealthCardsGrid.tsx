"use client";

import { HealthParameterCard } from "@/components/health-cards/HealthParameterCard";
import type { ParameterCardData } from "@/types/health";

interface HealthCardsGridProps {
  cards: ParameterCardData[];
}

export function HealthCardsGrid({ cards }: HealthCardsGridProps) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
      {cards.map((card) => (
        <HealthParameterCard key={card.parameter} data={card} />
      ))}
    </div>
  );
}

