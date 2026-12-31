import { cache } from 'react';
import { notFound } from 'next/navigation';
import { getPropertyDetails } from '@/lib/properties';
import { todayString } from '@/lib/config';
import PropertyView from './PropertyView';

// Availability changes with every booking, so this page is never cached.
export const dynamic = 'force-dynamic';

const load = cache((id) => getPropertyDetails(/^\d+$/.test(id) ? Number(id) : NaN));

export async function generateMetadata({ params }) {
  const details = await load((await params).id);
  if (!details) return { title: 'Property not found' };
  const { title, location, description, image } = details.property;
  const summary = (description || `Stay in ${location} with ResideX.`).slice(0, 160);
  return {
    title,
    description: summary,
    openGraph: { title: `${title} — ${location}`, description: summary, images: [image], type: 'website' },
  };
}

export default async function PropertyPage({ params }) {
  const details = await load((await params).id);
  if (!details) notFound();
  return <PropertyView {...details} today={todayString()} />;
}
