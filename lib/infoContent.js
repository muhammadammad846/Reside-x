// The text behind every "i" button. Each entry is a title, a short explanation
// and optional bullet points. To change what a popup says, edit it here.
export const INFO = {
  // ---------- Shared ----------
  currency: {
    title: 'Currency',
    text: 'Switches prices between Pakistani Rupees and US Dollars.',
    points: [
      'Hosts set prices in dollars. Rupee prices use a fixed rate, so treat them as an estimate.',
      'Your choice is remembered on this device.',
    ],
  },
  propertyCard: {
    title: 'Property card',
    text: 'A quick summary of one stay. Click the card for a closer look.',
    points: [
      'The price is for one night.',
      '🛏 bedrooms, 🚿 bathrooms, 👥 the most guests allowed.',
      '★ is the average score from guests who stayed. "New" means nobody has reviewed it yet.',
    ],
  },
  bookingStatus: {
    title: 'Booking status',
    text: 'Shows where a booking stands.',
    points: [
      'Pending: the host has not answered yet, and the dates are not held.',
      'Confirmed: the host accepted, and nobody else can book those dates.',
      'Declined: the host said no.',
      'Cancelled: the guest cancelled.',
    ],
  },
  editProfile: {
    title: 'Edit profile',
    text: 'Change your name or your password.',
    points: [
      'To keep your password, leave both password boxes empty.',
      'A new password needs at least 8 characters, plus your current one.',
      'Changing it signs you out on every other device.',
    ],
  },

  // ---------- Home ----------
  homeSearch: {
    title: 'Search stays',
    text: 'Finds stays that match your trip.',
    points: [
      'Destination matches a city, an area or a property name.',
      'Add both dates to hide stays already confirmed for those nights.',
      'Guests shows only stays with enough room.',
    ],
  },
  homeStays: { title: 'Available stays', text: 'How many properties are open for booking right now. Paused listings are not counted.' },
  homeCities: { title: 'Destinations', text: 'How many different cities and valleys have at least one stay open for booking.' },
  homeReviews: { title: 'Guest reviews', text: 'How many reviews guests have written for the stays listed now.' },
  homeRating: { title: 'Average rating', text: 'The average of every guest review for the stays listed now, out of 5 stars.' },
  homeProperties: {
    title: 'Featured properties',
    text: 'Every stay open for booking. Click one to see its amenities and reviews, then open its page to pick dates.',
    points: ['Anyone can browse. To book, sign in with a Guest account.'],
  },
  homeFilters: {
    title: 'Property types',
    text: 'Shows only one kind of stay, such as villas or chalets. Choose All to see everything again.',
    points: ['The type works together with your search, so both must match.'],
  },
  homeHow: { title: 'How ResideX works', text: 'The three steps of a stay, from finding a place to reviewing it.' },
  stepSearch: { title: 'Search and compare', text: 'Search by city, dates and group size, then sort by price or rating to compare stays.' },
  stepReserve: {
    title: 'Reserve with confidence',
    text: 'You send a booking request and the host answers it.',
    points: [
      'Your request starts as Pending.',
      'The dates are yours once the host confirms.',
      'You can follow it under My Bookings.',
    ],
  },
  stepReview: { title: 'Check in and review', text: 'Once your confirmed stay has started, you can rate it from My Bookings. Each guest can review a property once.' },
  homeWhy: { title: 'Why ResideX', text: 'What makes booking here easier. Each card explains one feature.' },
  featureSearch: { title: 'Date and city search', text: 'When you add dates, stays with a confirmed booking on those nights are left out of the results.' },
  featureReviews: { title: 'Reviews from real stays', text: 'Only a guest with a confirmed booking that has started can review a property. That keeps out reviews from people who never booked.' },
  featurePricing: { title: 'PKR and USD pricing', text: 'Use the switch at the top of the page to change currency. Rupee prices are an estimate from a fixed rate.' },
  featureDetail: { title: 'Clear listing details', text: 'Each listing shows its amenities, guest limit, cancellation terms and a calendar of free dates before you book.' },
  homeTestimonials: { title: 'What our guests say', text: 'The latest reviews with 4 or 5 stars, written by guests about stays on ResideX.' },
  testimonial: { title: 'Guest review', text: 'One guest\'s own words about the property named under the review. Open that property to read all its reviews.' },
  homeStart: {
    title: 'Create an account',
    text: 'An account is free. You choose one role when you sign up.',
    points: ['Guest: search, save and book stays.', 'Host: list properties and answer booking requests.'],
  },

  // ---------- Property details ----------
  detailAbout: { title: 'About this property', text: 'The host\'s own description of the place and its surroundings.' },
  detailAmenities: { title: 'What this place offers', text: 'Amenities the host says are included. If one matters to your trip, check it with the host.' },
  detailReviews: { title: 'Guest reviews', text: 'Reviews from guests who had a confirmed stay here, newest first.' },

  // ---------- Sign in and register ----------
  login: {
    title: 'Sign in',
    text: 'Use the email and password you registered with. You then go to the dashboard for your role.',
    points: ['You stay signed in for 7 days on this device.', 'After 10 wrong passwords, sign-in for that email pauses for up to 15 minutes.'],
  },
  demoAccounts: {
    title: 'Demo accounts',
    text: 'Ready-made accounts for trying each role. Click one to fill in the form, then press Sign In.',
    points: ['These appear only while demo mode is on.'],
  },
  registerRole: { title: 'Choose a role', text: 'Your role decides which dashboard you get. It cannot be changed later, and each role needs its own email.' },
  roleGuest: { title: 'Guest account', text: 'For travelers. Search stays, save favorites, send booking requests and review your stays.' },
  roleHost: { title: 'Host account', text: 'For property owners. List properties, accept or decline requests and follow your earnings.' },
  registerDetails: {
    title: 'Your details',
    text: 'What we need to create your account.',
    points: ['Your email is how you sign in, so it cannot be changed later.', 'The password needs at least 8 characters.'],
  },

  // ---------- Guest dashboard ----------
  guestBrowse: { title: 'Browse properties', text: 'Search every stay and send a booking request. Click a card for details, or Book Now to open its calendar.' },
  guestBookings: { title: 'My bookings', text: 'Every booking you have made, with its dates, total and status. You can cancel until the check-in day, and review once the stay has started.' },
  guestFavorites: { title: 'Saved properties', text: 'Stays you marked with the heart. Click the heart again to remove one. Saving a stay does not reserve it.' },
  guestProfile: { title: 'My profile', text: 'Your account details. Use Edit Profile to change your name or password.' },
  guestFilters: {
    title: 'Search and filters',
    text: 'Narrows the list as you type or choose.',
    points: ['Search matches a city, an area or a property name.', 'Max Price is the most you want to pay for one night.', 'Every filter you set must match.'],
  },
  guestCities: { title: 'City shortcuts', text: 'Shows stays in one city with a single click. Choose All Cities to clear it.' },
  guestReview: { title: 'Rate your stay', text: 'Your stars and comment appear on the property page with your name. You can review each property once.' },
  guestCalendar: {
    title: 'Choose your dates',
    text: 'Click your check-in day, then your check-out day.',
    points: [
      'Crossed-out days are not available.',
      'You can check out on a day when another guest arrives.',
      'The dates are held for you only once the host accepts.',
    ],
  },
  propertyPage: {
    title: 'Property page',
    text: 'Everything about this stay, with a calendar to book it.',
    points: ['Share copies a link you can send to friends or family.', 'You need a Guest account to book.'],
  },

  // ---------- Host dashboard ----------
  hostOverview: { title: 'Host overview', text: 'A summary of your listings, bookings and earnings.' },
  hostProperties: { title: 'My properties', text: 'All your listings. Add a new one, edit its details, pause it or delete it.' },
  hostBookings: {
    title: 'Booking requests',
    text: 'Requests from guests for your properties. Accept or decline each pending one.',
    points: ['Accepting reserves the dates.', 'You cannot accept two bookings that share a night at the same property.'],
  },
  hostEarnings: { title: 'Earnings', text: 'What your confirmed bookings are worth, in total and for each property.' },
  hostProfile: { title: 'Profile', text: 'Your account details. Use Edit Profile to change your name or password.' },
  hostTotalProperties: { title: 'Total properties', text: 'All your listings, including paused ones. The green line shows how many guests can book now.' },
  hostTotalBookings: { title: 'Total bookings', text: 'Pending and confirmed bookings across your properties. Declined and cancelled ones are not counted.' },
  hostConfirmedEarnings: { title: 'Confirmed earnings', text: 'The full value of every booking you have accepted, before the 12% ResideX commission.' },
  hostRating: { title: 'Average rating', text: 'The average rating across your reviewed properties. It stays empty until your first review.' },
  hostYourProperties: { title: 'Your properties', text: 'A quick look at each listing. To edit one, open My Properties.' },
  hostPropertyCard: {
    title: 'Your listing',
    text: 'One of your properties and how it is doing.',
    points: ['Active: guests can find and book it.', 'Paused: hidden from the homepage and closed to new bookings.', 'Bookings counts pending and confirmed ones.'],
  },
  hostGross: { title: 'Total confirmed earnings', text: 'The full value of every booking you have accepted, before commission.' },
  hostNet: { title: 'Net host payout', text: 'Your share after the 12% ResideX commission: 88% of confirmed earnings. This is a calculation, not a record of money sent.' },
  hostPending: { title: 'Pending requests value', text: 'What the requests still waiting for your answer are worth, before commission.' },
  hostByProperty: { title: 'Earnings by property', text: 'Confirmed earnings for each listing, so you can see which ones do best.' },
  hostAdd: {
    title: 'Add a property',
    text: 'Creates a new listing. It goes live as soon as you save it.',
    points: ['Title, location and price are required.', 'Set the price in US dollars. Guests can also see it in rupees.', 'The image link must start with https://. Leave it empty if you will upload photos, which you can do right after saving.'],
  },
  hostEdit: { title: 'Edit a property', text: 'Changes show to guests at once. A new price applies to new bookings only. Set the status to Paused to stop new bookings.' },
  hostPhotos: {
    title: 'Property photos',
    text: 'Add up to 8 photos. Guests can browse them on the property page.',
    points: [
      'The cover photo is the one shown on cards and in search.',
      'JPG, PNG and WebP work. Large photos are made smaller for you.',
      'Location details hidden in phone photos are removed before upload.',
    ],
  },
  hostCalendar: {
    title: 'Property calendar',
    text: 'Shows which nights are booked, and lets you keep nights for yourself.',
    points: [
      'Guests cannot book blocked dates, and see them only as not available.',
      'You cannot block nights that already have a confirmed booking.',
      'Unblock dates at any time to open them again.',
    ],
  },

  // ---------- Admin dashboard ----------
  adminOverview: { title: 'Platform overview', text: 'The main numbers for the whole platform.' },
  adminHosts: {
    title: 'Manage hosts',
    text: 'Every host account.',
    points: ['Suspend: signs the host out and hides their properties.', 'Activate: restores the account.', '🗑️ permanently deletes the host with their properties and bookings.'],
  },
  adminGuests: {
    title: 'Manage guests',
    text: 'Every guest account.',
    points: ['Flag: marks an account to watch. The guest can still sign in and book.', 'Remove: permanently deletes the guest with their bookings and reviews.'],
  },
  adminActivity: { title: 'Activity feed', text: 'The latest 30 events, newest first: sign-ups, listings, bookings, reviews and admin actions.' },
  adminReports: { title: 'Platform reports', text: 'Revenue, users and listings for the whole platform, worked out from current data.' },
  chartMonths: {
    title: 'Bookings by check-in month',
    text: 'How many stays start in each month: the last 5 months, this month and the next 6.',
    points: ['Counts confirmed and pending bookings. Point at a bar to see each.', 'Declined and cancelled bookings are left out.'],
  },
  chartCities: { title: 'Confirmed revenue by city', text: 'The full value of confirmed bookings in each city, before commission. It covers every booking so far, whatever its date.' },
  chartStatuses: { title: 'Bookings by status', text: 'Every booking so far, grouped by where it stands now.', points: ['Many declined bookings can mean hosts are not keeping their calendars up to date.'] },
  adminTotalHosts: { title: 'Total hosts', text: 'All host accounts. The small line shows how many are active.' },
  adminTotalGuests: { title: 'Total guests', text: 'All registered guest accounts, including flagged ones.' },
  adminCommission: { title: 'Platform commission', text: 'ResideX\'s 12% share of all confirmed bookings. This is a calculation, not money collected.' },
  adminTotalBookings: { title: 'Total bookings', text: 'Every booking ever made, whatever its status.' },
  adminTopHosts: { title: 'Top hosts by earnings', text: 'The four hosts with the highest confirmed earnings, before commission.' },
  adminQuickStats: { title: 'Quick stats', text: 'Counts worth checking daily, such as suspended hosts and flagged guests.' },
  adminRevenue: { title: 'Confirmed gross revenue', text: 'The full value of all confirmed bookings, before commission is taken out.' },
  adminUsers: { title: 'Registered users', text: 'All host and guest accounts together. Admin accounts are not counted.' },
  adminProperties: { title: 'Total properties', text: 'Every listing on the platform. The green line shows what share is active.' },
  adminHealth: { title: 'Platform health summary', text: 'The key totals in one place. Average booking value counts confirmed bookings only.' },
};
