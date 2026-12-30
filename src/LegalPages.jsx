import React from "react";
import "./LegalPages.css";

// Replace these with verified operator/contact details before a public launch.
// The prototype deliberately does not invent a registered business or email address.
const operatorName = "Easy Life university project team";
const supportEmail = "";
const privacyEmail = "";
const updatedDate = "30 December 2026";

function ContactDetails({ privacy = false }) {
  const email = privacy ? privacyEmail : supportEmail;
  return (
    <p>
      {email ? (
        <>
          Contact {operatorName} at <a href={`mailto:${email}`}>{email}</a>.
        </>
      ) : (
        <>
          The project administrator is the contact for supervised testing. A public
          {privacy ? " data protection officer contact" : " customer support channel"} has not
          yet been established. Do not send personal documents through unofficial channels.
        </>
      )}
    </p>
  );
}

function LegalSection({ title, children }) {
  return (
    <section className="el-legal-section">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

function LegalPage({ title, children, otherPage, otherLabel }) {
  return (
    <main className="hero el-legal-page" aria-labelledby="el-legal-title">
      <div className="decor decor-left" aria-hidden="true" />
      <div className="decor decor-right" aria-hidden="true" />
      <div className="decor decor-ring" aria-hidden="true" />
      <div className="decor decor-lines" aria-hidden="true" />

      <article className="el-legal-content">
        <header className="el-legal-heading">
          <h1 id="el-legal-title">{title}</h1>
          <p>Last updated: {updatedDate}</p>
        </header>

        <div className="el-legal-notice">
          <strong>University project prototype</strong>
          <p>
            Easy Life is currently presented for academic demonstration and supervised testing,
            not as a licensed commercial service. Use fictional test information and documents,
            not real bookings or identity documents.
          </p>
        </div>

        {children}

        <div className="el-legal-navigation">
          <a href="/">Back to Home</a>
          <a href={otherPage}>{otherLabel}</a>
        </div>
      </article>
    </main>
  );
}

export function TermsOfService() {
  return (
    <LegalPage title="Terms of Service" otherPage="/privacy" otherLabel="Privacy Policy">
      <LegalSection title="1. About Easy Life">
        <p>
          Easy Life is a property maintenance platform designed to connect customers with
          individual workers and maintenance firms in the Sultanate of Oman. These terms
          describe the intended use of the platform. The current version is operated by{" "}
          {operatorName} as an academic prototype. It is not intended for actual paid
          maintenance transactions.
        </p>
      </LegalSection>

      <LegalSection title="2. Accounts and eligibility">
        <p>
          Users must be at least 18 years old and able to enter into a binding agreement under
          applicable Omani law. Users must provide accurate information, keep their login
          credentials private and report suspected unauthorised access. Users must not
          impersonate another person or submit false verification information.
        </p>
      </LegalSection>

      <LegalSection title="3. Worker and maintenance firm registration">
        <p>
          Workers and maintenance firms must submit the information and documents requested in
          the relevant application form. A provider must receive administrative approval before
          offering services through the platform. Platform approval is not a government licence
          or a guarantee of workmanship. Providers are responsible for holding the
          qualifications, commercial registrations, work authorisations and permits required
          for their work.
        </p>
      </LegalSection>

      <LegalSection title="4. Service bookings">
        <p>
          Customers select a service, describe the task, provide the location, choose a
          provider and select an available appointment. A request remains pending until the
          provider accepts it. A provider may reject a request that cannot be performed safely
          or within their capabilities. Customers and providers should check the booking
          details and agree on any necessary corrections before work starts.
        </p>
      </LegalSection>

      <LegalSection title="5. Rates and payments">
        <p>
          Hourly rates are set by service providers and displayed in Omani rials (OMR).
          Estimated task duration is not a guaranteed final price. The platform calculates the
          recorded labour total from the agreed hourly rate and the actual hours recorded for
          the booking. Any additional materials, applicable taxes or other charges must be
          disclosed and agreed before additional work is undertaken. The prototype does not
          process online payments. For real commercial services, the responsible supplier must
          issue the legally required invoice and honour the agreed price and applicable
          warranties.
        </p>
      </LegalSection>

      <LegalSection title="6. Cancellation, correction and refunds">
        <p>
          Customers can use the cancellation option when it is available for a booking;
          providers can decline pending requests, and administrators may cancel eligible
          bookings. If details are incorrect, the parties should agree on a correction or
          cancel and submit a replacement request where appropriate. The current prototype does
          not collect cancellation fees or service payments and does not process refunds. In a
          commercial service, any refund, rectification or compensation due under Omani law
          remains available; these terms do not remove those rights.
        </p>
      </LegalSection>

      <LegalSection title="7. Customer responsibilities">
        <p>
          Customers must describe their tasks honestly, provide a correct address, ensure safe
          and lawful access to the property and treat service providers respectfully. Customers
          must not request illegal or unsafe work or upload images containing another person's
          private information without permission.
        </p>
      </LegalSection>

      <LegalSection title="8. Provider responsibilities">
        <p>
          Providers must maintain accurate profiles, availability and prices, deliver accepted
          work with reasonable skill and care, and comply with applicable safety and
          professional requirements. Actual hours must be recorded honestly. Customer contact
          details, addresses and task images may be used only to manage and perform the
          relevant booking, not for advertising, harassment or disclosure to unrelated parties.
        </p>
      </LegalSection>

      <LegalSection title="9. Reviews and account management">
        <p>
          Reviews should reflect genuine service experiences and must not contain threats,
          misleading information or unnecessary personal details. Easy Life may deactivate
          accounts or restrict access for misuse, false information, safety concerns or
          unlawful conduct. Such actions do not remove any mandatory rights or obligations
          arising from past bookings.
        </p>
      </LegalSection>

      <LegalSection title="10. Responsibility and disputes">
        <p>
          The platform facilitates bookings; providers are responsible for the work they agree
          to perform. Easy Life remains responsible for its own obligations under applicable
          law. Nothing in these terms excludes liability or consumer remedies that cannot
          lawfully be excluded. Parties should preserve booking records and raise concerns
          promptly with the provider and platform administrator. Consumers may also contact
          Oman's{" "}
          <a href="https://cpa.gov.om/" target="_blank" rel="noopener noreferrer">
            Consumer Protection Authority
          </a>{" "}
          or pursue other remedies available under Omani law.
        </p>
        <ContactDetails />
      </LegalSection>

      <LegalSection title="11. Applicable law and changes">
        <p>
          These terms are intended to be interpreted under the laws of the Sultanate of Oman,
          including its consumer protection and electronic transaction requirements. Disputes
          may be referred to the competent Omani authorities or courts. The terms may be
          revised as the system develops. Material changes should be clearly communicated
          before they apply and must not override mandatory legal rights.
        </p>
      </LegalSection>
    </LegalPage>
  );
}

export function PrivacyPolicy() {
  return (
    <LegalPage title="Privacy Policy" otherPage="/terms" otherLabel="Terms of Service">
      <LegalSection title="1. Who is responsible for your information">
        <p>
          This policy explains the information handled by Easy Life, a property maintenance
          platform prototype managed by {operatorName}. It has been drafted with reference to
          Oman's Personal Data Protection Law (Royal Decree 6/2022, as amended by Royal Decree
          68/2026) and its Executive Regulations (Ministerial Decision 34/2024).
        </p>
        <ContactDetails privacy />
      </LegalSection>

      <LegalSection title="2. Information we collect">
        <p>
          Information is provided by users through registration, provider applications, profile
          forms and service bookings. The system also generates booking, review and account
          activity records.
        </p>
        <ul>
          <li>
            Account information: full name, email address, phone number, account role and
            status, and protected password credentials.
          </li>
          <li>
            Provider applications: identification documents, contact information,
            qualifications or supporting certificates, and commercial registration information
            and documents for maintenance firms.
          </li>
          <li>
            Provider profiles: service categories, location, experience, description, hourly
            rate, availability, profile and portfolio photographs.
          </li>
          <li>
            Booking information: service, task description, estimated duration, appointment
            time, customer's address and contact details, optional task photograph, booking
            status, recorded hours and calculated price.
          </li>
          <li>Ratings, reviews, booking notifications and technical session information.</li>
        </ul>
        <p>
          The prototype does not collect card details or process online payments. Please use
          fictional data and sample documents during demonstrations.
        </p>
      </LegalSection>

      <LegalSection title="3. Why we use information">
        <p>
          Information is used to create and authenticate accounts, review provider
          applications, publish selected provider profiles, match services with available
          providers, manage bookings and appointments, coordinate a requested service,
          calculate recorded prices, display reviews and send booking notifications. Authorised
          administrators use information to manage accounts, applications and bookings, and to
          investigate misuse.
        </p>
        <p>
          Before real personal data is processed, the operator must establish an appropriate
          basis under Omani law. Where consent is required, it must be informed, explicit and
          recorded before processing. Any use of a statutory exception, including necessary
          contractual processing where its legal conditions are satisfied, must be documented.
          A new purpose must not be introduced without the required notice and legal basis.
        </p>
      </LegalSection>

      <LegalSection title="4. Who can access information">
        <ul>
          <li>
            The selected worker or maintenance firm receives relevant booking information,
            including the customer's name, task details and general location. The customer's
            telephone number is shown to that provider while the booking is pending or
            accepted. The detailed address is available to the assigned provider for accepted
            and completed bookings.
          </li>
          <li>
            Optional task images are accessible to the customer and assigned provider for
            relevant booking stages, including completed bookings.
          </li>
          <li>
            Published provider profiles expose selected profile information, photographs,
            rates, availability and rating summaries to people browsing services.
          </li>
          <li>
            Reviews contain the customer's name, rating and optional comment and may be
            displayed in booking records and the provider dashboard.
          </li>
          <li>
            Authorised administrators can access registration and verification information and
            relevant booking records for account management and review. Identity and
            verification documents are not intended for public profiles.
          </li>
        </ul>
        <p>
          Providers must keep customer information confidential. Personal information must not
          be disclosed for unrelated purposes. Any legally required disclosure to a competent
          authority must follow the applicable law.
        </p>
      </LegalSection>

      <LegalSection title="5. Identity documents and children's information">
        <p>
          Provider documents are requested to check eligibility and qualifications. The
          prototype must not be used to collect genuine identity documents or sensitive
          personal information. A production operator must assess whether uploaded documents
          contain data regulated by Article 5 of the Personal Data Protection Law, obtain any
          required permit unless a lawful exception applies, restrict access and collect only
          what is necessary. The platform is intended for adults and should not be used to
          collect information about children without the required legal safeguards.
        </p>
      </LegalSection>

      <LegalSection title="6. Storage, security and retention">
        <p>
          The application uses a Django backend, PostgreSQL database and storage for uploaded
          files. Passwords use Django's password-hashing mechanism. The application uses
          authenticated sessions and role-based access controls to restrict protected records.
          These measures do not guarantee absolute security.
        </p>
        <p>
          Deactivating an account stops its use but does not automatically delete its personal
          data, documents or historical bookings. The prototype does not yet include a complete
          retention or erasure procedure. Before public use, the operator must apply a
          documented deletion schedule consistent with Omani law, remove data once its
          processing purpose ends, and retain it only when an applicable lawful exception
          permits retention, such as an unresolved dispute or legal obligation.
        </p>
        <p>
          Any future hosting or external processing services must be identified to users.
          Transfers outside Oman must be assessed and governed by the applicable data transfer
          requirements. No production hosting location or external data processor is asserted
          in this prototype policy.
        </p>
      </LegalSection>

      <LegalSection title="7. Cookies, notifications and external links">
        <p>
          Session and security cookies help maintain login sessions and protect submitted
          forms. Temporary browser storage may remember interface preferences or the last
          account navigation state. The prototype provides in-platform booking notifications,
          not SMS marketing. Commercial marketing must not be introduced without the required
          consent and an effective opt-out. External websites, including social media linked in
          the footer, apply their own privacy policies when you visit them.
        </p>
      </LegalSection>

      <LegalSection title="8. Your data protection rights">
        <p>
          Subject to applicable legal conditions, individuals may withdraw consent, request
          correction or restriction, request a copy or transfer of their information, request
          deletion and object to decisions from automated processing, with human review of such
          objections. They may also receive notice of qualifying personal data breaches.
        </p>
        <p>
          For a supervised project test, contact the project administrator. Before production
          use, a named operator and a reachable data protection officer must provide a working
          channel for written rights requests. Such requests are generally handled without
          charge and answered within the applicable 45-day period under the Executive
          Regulations. Where a lawful refusal is necessary, the reasons must be communicated.
        </p>
        <ContactDetails privacy />
      </LegalSection>

      <LegalSection title="9. Data breaches and complaints">
        <p>
          The operator must investigate and document suspected data breaches and make the
          required notifications to the Ministry and affected individuals within the applicable
          legal deadlines. The Executive Regulations provide a 72-hour notification period for
          qualifying breaches. Individuals may submit a privacy complaint to the{" "}
          <a
            href="https://www.mtcit.gov.om/sectors/governance/personal"
            target="_blank"
            rel="noopener noreferrer"
          >
            Ministry of Transport, Communications and Information Technology
          </a>{" "}
          through its data protection services.
        </p>
      </LegalSection>

      <LegalSection title="10. Updates to this policy">
        <p>
          This policy is a draft for the current academic prototype. If the types of
          information, recipients or processing purposes change, this policy must be updated
          and any required notice or fresh consent obtained before the new processing starts.
        </p>
      </LegalSection>
    </LegalPage>
  );
}
