import Link from 'next/link';

export const metadata = { title: 'Privacy Policy' };

const SUPPORT_EMAIL = process.env.NEXT_PUBLIC_SUPPORT_EMAIL;

// Starter text that describes what the app stores. Have a lawyer review it before launch.
export default function PrivacyPage() {
  return (
    <main className="text-page">
      <Link href="/">← Back to home</Link>
      <h1>Privacy Policy</h1>

      <h2>What we store</h2>
      <ul>
        <li>Your name, email address, role and the date you joined.</li>
        <li>Your password in scrambled (hashed) form. We cannot read it.</li>
        <li>Your bookings, saved properties, reviews and listings, including photos you upload.</li>
        <li>A log of activity on the platform, such as sign-ups and bookings, which can include your name.</li>
      </ul>

      <h2>Who can see it</h2>
      <ul>
        <li>Reviews appear publicly with your name, and listings appear publicly with the host&apos;s name.</li>
        <li>When you request a booking, the host sees your name, email address and dates.</li>
        <li>Administrators can see account and booking details to run the platform.</li>
      </ul>

      <h2>Cookies and device storage</h2>
      <p>We use one cookie to keep you signed in for up to 7 days. Your browser also remembers your currency choice and that you have seen the opening animation. We do not use advertising or tracking cookies.</p>

      <h2>Images from other sites</h2>
      <p>Property photos can load from other websites, such as Unsplash. Those sites receive your IP address when a photo loads.</p>

      <h2>Deleting your data</h2>
      <p>Ask us to remove your account and we will delete it with its bookings, reviews and listings. Entries in the activity log can remain.</p>

      {SUPPORT_EMAIL && (
        <>
          <h2>Contact</h2>
          <p>Privacy requests: <a href={`mailto:${SUPPORT_EMAIL}`}>{SUPPORT_EMAIL}</a></p>
        </>
      )}
    </main>
  );
}
