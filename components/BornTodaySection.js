import { getBornTodayCelebritiesByIndustry } from '../lib/bornToday';
import BornTodayClient from './BornTodayClient';

export default async function BornTodaySection() {
  const { dateLabel, byIndustry } = await getBornTodayCelebritiesByIndustry();
  if (!byIndustry?.all || byIndustry.all.length === 0) return null;

  return <BornTodayClient dateLabel={dateLabel} byIndustry={byIndustry} />;
}
