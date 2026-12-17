import Link from "next/link";

const pageContent = {
  agreement: {
    eyebrow: "SELLER LEGAL",
    title: "Seller Agreement",
    intro: "The working agreement between you and FLEX when you open and operate a seller studio.",
    sections: [
      ["1. Opening your studio", "By creating a seller account, you confirm that the information you provide is accurate, that you are authorized to represent the business, and that you will keep your account details current."],
      ["2. Your products and listings", "You are responsible for the products, images, descriptions, prices, availability, and claims published through your studio. Listings must be lawful, accurate, and suitable for the customers who see them."],
      ["3. Orders and customer care", "You agree to process accepted orders promptly, package products with care, provide accurate dispatch information, and respond to customer and FLEX support requests within a reasonable time."],
      ["4. Payouts and records", "FLEX may use the payout details you provide to settle eligible marketplace earnings. You are responsible for the accuracy of those details and for any taxes, duties, or records required for your business."],
      ["5. Account standards", "Keep your password private and notify FLEX if you believe your account has been used without permission. FLEX may pause listings or account access when needed to protect customers, sellers, or the marketplace."],
      ["6. Contact", "Questions about this agreement can be raised through the FLEX support channel available in your seller workspace."]
    ]
  },
  privacy: {
    eyebrow: "SELLER LEGAL",
    title: "Privacy Policy",
    intro: "How FLEX uses the information needed to create, secure, and operate your seller account.",
    sections: [
      ["1. Information we collect", "We collect the seller identity, contact, storefront, payout, and account information you submit during onboarding or update in your workspace. We also receive technical information needed to keep the service reliable and secure."],
      ["2. How we use it", "Your information helps us create your seller profile, display your storefront, process orders, arrange settlements, provide support, prevent abuse, and communicate important service updates."],
      ["3. Payout information", "Bank and tax details are used for seller settlements and related account operations. They are not intended to be displayed in public product or storefront responses."],
      ["4. Sharing and service providers", "We may share information with service providers that help operate hosting, storage, payments, communications, analytics, and security. Those providers receive only the access needed for their service."],
      ["5. Your choices", "You can review or update available profile information from your seller workspace. For privacy questions or requests, contact FLEX support with the email linked to your account."],
      ["6. Updates", "We may update this policy as the seller service changes. The effective date shown on this page identifies the version presented during onboarding."]
    ]
  },
  terms: {
    eyebrow: "SELLER LEGAL",
    title: "Terms of Service",
    intro: "The rules for using FLEX Seller Studio and participating in the FLEX marketplace.",
    sections: [
      ["1. Service access", "FLEX provides tools for managing a seller profile, storefront, catalog, orders, and settlements. You may use the service only for legitimate business activity and in accordance with applicable law."],
      ["2. Your responsibilities", "You are responsible for your account credentials, submitted content, product compliance, inventory accuracy, fulfillment, customer communications, and any permissions needed to sell the products you list."],
      ["3. Prohibited activity", "Do not upload harmful or misleading content, impersonate another person or business, manipulate orders or reviews, infringe intellectual property, misuse customer data, or attempt to disrupt the service."],
      ["4. Content and permissions", "You keep ownership of content you provide, while granting FLEX permission to host, display, format, and promote that content as needed to operate the marketplace and show your storefront."],
      ["5. Availability and changes", "Features may change as FLEX improves the service. We may restrict or end access when an account creates risk, violates these terms, or is no longer eligible for seller participation."],
      ["6. Questions", "For questions about these terms, contact FLEX support from the email associated with your seller account."]
    ]
  }
};

export default function SellerLegalPage({ type }) {
  const content = pageContent[type];
  return <main className="seller-legal-page">
    <header className="legal-header">
      <Link href="/login" className="onboarding-brand" aria-label="FLEX Seller Studio home">FLEX <span>SELLER STUDIO</span></Link>
      <Link href="/register" className="legal-return"><span aria-hidden="true">&larr;</span> Return to registration</Link>
    </header>
    <div className="legal-layout">
      <article className="legal-document">
        <p className="onboarding-kicker">{content.eyebrow}</p>
        <h1>{content.title}</h1>
        <p className="legal-intro">{content.intro}</p>
        <p className="legal-effective">Effective September 15, 2026 <span aria-hidden="true">/</span> Version {type === "agreement" ? "SA" : type === "privacy" ? "PP" : "TS"}-2026.09</p>
        <div className="legal-sections">{content.sections.map(([heading, body]) => <section key={heading}><h2>{heading}</h2><p>{body}</p></section>)}</div>
        <Link href="/register" className="button primary legal-button">Back to seller registration <span aria-hidden="true">&rarr;</span></Link>
      </article>
      <aside className="legal-aside">
        <img src="/assets/seller-onboarding-store.png" alt="Bright fashion studio with clothing and folded garments" />
        <div className="legal-aside-copy"><span>FLEX Seller Studio</span><strong>Clear terms for a considered marketplace.</strong></div>
      </aside>
    </div>
  </main>;
}
