import Link from 'next/link';

export const metadata = { title: 'Terms of Service' };

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

// Starter text that describes how the site works. Have a lawyer review it before launch.
export default function TermsPage() {
  return (
    <main className="text-page">
      <Link href="/">← Back to home</Link>
      <h1>Terms of Service</h1>

      <h2>What ResideX does</h2>
      <p>ResideX lets hosts list properties and guests request to book them. The booking is an agreement between the guest and the host.</p>

      <h2>Your account</h2>
      <p>Give accurate details and keep your password private. You are responsible for what happens under your account. We may suspend or remove accounts that break these terms.</p>

      <h2>Bookings</h2>
      <p>A booking request is not a reservation until the host confirms it. ResideX shows the total for a booking but does not collect payment on this site.</p>

      <h2 id="cancellation">Cancellation</h2>
      <p>Guests can cancel from My Bookings until the day a confirmed stay starts. Each listing shows its own cancellation terms, which apply to any money agreed with the host.</p>

      <h2>Listings</h2>
      <p>Hosts must have the right to rent out what they list, and must describe it truthfully, including amenities, guest limits and price.</p>

      <h2>Reviews</h2>
      <p>Only guests whose confirmed stay has started can review a property. Reviews must be honest and about that stay.</p>

      {SUPPORT_EMAIL && (
        <>
          <h2>Contact</h2>
          <p>Questions about these terms: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
        </>
      )}
    </main>
  );
}
