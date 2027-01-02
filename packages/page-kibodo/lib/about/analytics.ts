/**
 * What Vercel Analytics collects, for the About page. The values are those
 * listed in https://vercel.com/docs/analytics/privacy-policy, check it when
 * upgrading `@vercel/analytics`.
 */
export const analytics = {
  title: "Analytics and your data",
  intro:
    "kibodo uses Vercel Web Analytics to learn how many people visit, where they come from and which devices they use. In the EU, the rest of the European Economic Area and the UK, it is off until you allow it; elsewhere, it is on until you opt out. It sets no cookies, and kibodo sends no events of its own, only page views.",
  collectedTitle: "Collected with each page view",
  collected: [
    ["Time", "When the page was opened."],
    [
      "Page address",
      "The address of the kibodo page, such as /progress, including anything after a ? or # in it.",
    ],
    [
      "Referrer",
      "The address of the site that linked you here, on the first page of a visit only.",
    ],
    [
      "Approximate location",
      "Country, region and city. Vercel works it out from the request; your browser is never asked for its location.",
    ],
    ["Browser", "Name and version."],
    ["Operating system", "Name and version."],
    ["Device type", "Desktop, tablet or mobile."],
    ["Script version", "The version of the analytics script and package."],
  ],
  extentTitle: "To which extent",
  extent: [
    "To know whether to ask you first, our server looks at the country Vercel derives from your IP address when you open the site. We do not store it. If the country is unknown, we ask.",
    "To count visitors, Vercel derives a hash from the request. According to Vercel, it is discarded after 24 hours, and the data is not associated with an IP address or used to follow you across sites.",
    "We see totals, such as visits per page, country or browser. We cannot look up what one person did.",
    "The data is processed by Vercel, which also hosts this site. Like any host, Vercel receives your IP address and the technical details of every request in order to answer it, whether or not analytics are on. Requests to the analytics address on this site carry the same cookies as any other request to it, including the sign-in cookie if you have an account.",
  ],
  neverTitle: "Never sent to analytics",
  never: [
    "What you type, your keystrokes and their timing.",
    "Your lessons, speed, accuracy and progress.",
    "Your settings, handle and passkeys.",
  ],
  optOutTitle: "If you opt out, or have not allowed it",
  optOut: [
    "Nothing in the table above is collected, and the analytics script is not loaded again. If it was already loaded, it stops sending at once.",
    "We still count page visits, on our own server instead of Vercel Analytics: each one adds 1 to a single number for that day. We do not record which page it was, who you are, or anything about your device.",
    "Page views from while analytics were on cannot be removed, since nothing links them to you.",
    "The choice is stored in this browser. With an account it is also saved there, and applies on other devices once you sign in on them.",
  ],
  source: "Vercel's description of the data",
} as const;
