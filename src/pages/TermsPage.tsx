import React, { useEffect } from 'react';
import { LegalLayout } from '../components/LegalLayout';

export const TermsPage: React.FC = () => {
  useEffect(() => {
    document.title = 'Terms of Service - Skin Triage';
  }, []);

  return (
    <LegalLayout>
      <h1>Skin Triage Subscriber Terms of Service</h1>
      <p>Last Modified: April 16, 2026</p>
      <p>
        These Subscriber Terms of Service (these <strong>“Terms”</strong>) are a binding agreement between you and
        Skin Triage, LLC (<strong>“Company,”</strong> “we,” “us,” or “our”). These Terms govern your access to and use
        of the Services, including the Website, the App, the Platform, and any related content, functionality,
        subscriptions, features, communications, and services made available by or on behalf of Company.
      </p>
      <p>
        Please read these terms carefully. By clicking “I Accept,” creating an account, purchasing a subscription,
        accessing or using the Services, or otherwise affirmatively accepting these Terms, you acknowledge that you
        have read, understand, and agree to be bound by these Terms and our Privacy Policy. If you do not agree to
        these Terms or the Privacy Policy, you must not access or use the Services.
      </p>
      <p>
        The Services are offered only to individuals who are at least eighteen (18) years of age and are legally
        capable of entering into a binding agreement. By accepting these Terms or accessing or using the Services, you
        represent and warrant that you meet these eligibility requirements.
      </p>
      <p>
        Our Services are consumer-facing, non-clinical portal, subscription, administrative, technology, access, support,
        and related services. Company is not a physician, medical practice, hospital, or other healthcare provider,
        does not practice medicine, and does not furnish Medical Services. Company is not a Covered Entity or
        Business Associate under HIPAA with respect to the Services and does not create, receive, maintain, or transmit
        PHI through Company&apos;s own systems in connection with the furnishing of Medical Services. Any Medical Services
        are furnished, if at all, by independent Participating Providers, and medical intake, clinical submissions, PHI,
        and clinical communications are handled through the Secure Clinical Platform and by the applicable
        Participating Provider, and not by Company.
      </p>

      <h2>1. Definitions.</h2>
      <p><strong>1.1</strong> “Account” means the registered account created by or for Subscriber to access or use the Services.</p>
      <p><strong>1.2</strong> “Applicable Law” means all applicable federal, state, and local laws, statutes, ordinances, rules, regulations, orders, guidance having the force of law, and other binding legal requirements applicable to Company, Subscriber, the Services, the Medical Services, or the subject matter of these Terms.</p>
      <p><strong>1.3</strong> “Authorized Payment Method” means the valid credit card, debit card, ACH authorization, or other payment method designated by Subscriber for payment of Fees.</p>
      <p><strong>1.4</strong> “Billing Cycle” means the recurring or non-recurring billing period, purchase period, usage period, or other payment interval applicable to the Services, as designated by Company from time to time.</p>
      <p><strong>1.5</strong> “Communications” means emails, text messages, push notifications, portal messages, in-app messages, and other communications sent by or on behalf of Company relating to the Services, an Account, billing, support, operational matters, updates, or other service-related matters.</p>
      <p><strong>1.6</strong> “Company Content” means the Services, the Platform, and all content, functionality, software, technology, text, graphics, images, audio, video, designs, compilations, trademarks, logos, service marks, trade names, and other materials made available by Company or on its behalf through or in connection with the Services, excluding Subscriber Content.</p>
      <p><strong>1.7</strong> “Credentials” means usernames, passwords, passcodes, multifactor-authentication credentials, and any other security credentials associated with an Account.</p>
      <p><strong>1.8</strong> “Fees” means all one-time fees, recurring fees, per-use fees, Submission Credit fees, usage-based charges, taxes, and other amounts payable by Subscriber in connection with the Services.</p>
      <p><strong>1.9</strong> “Feedback” means any suggestions, ideas, enhancement requests, recommendations, comments, reviews, ratings, testimonials, or other feedback submitted by or on behalf of Subscriber regarding the Services or Company Content.</p>
      <p><strong>1.10</strong> “HIPAA Vendor” means the third-party secure platform provider, vendor, or technology provider used in connection with Medical Services to facilitate medical intake, clinical image submission, PHI handling, clinical communications, or other secure functionality.</p>
      <p><strong>1.11</strong> “Medical Services” means the professional healthcare, screening, review, assessment, consultation, clinical impression, treatment, follow-up, referral, or other clinical services, if any, furnished by or on behalf of a Participating Provider, and not by Company.</p>
      <p><strong>1.12</strong> “Non-Clinical Information” means basic account, contact, subscription, billing, payment-processing, customer-service, support, technical, platform-usage, and other administrative or operational information relating to Subscriber&apos;s use of the Services, in each case to the extent such information does not constitute PHI or other medical information.</p>
      <p><strong>1.13</strong> “Participating Provider” means an independent physician, dermatologist, medical practice, clinician, or other healthcare provider or provider group that participates in connection with the Services and may furnish Medical Services to Subscribers. For clarity, a Participating Provider is not, by virtue of these Terms or the Services or otherwise, an employee, agent, partner, or representative of Company for purposes of furnishing medical care.</p>
      <p><strong>1.14</strong> “PHI” or “Protected Health Information” means “protected health information,” as defined pursuant to the Health Insurance Portability and Accountability Act of 1996, as amended, and its implementing regulations, to the extent applicable.</p>
      <p><strong>1.15</strong> “Plan” means any pricing tier, package, prepaid offering, subscription, Submission Credit bundle, or other access arrangement made available by Company from time to time.</p>
      <p><strong>1.16</strong> “Platform” means, collectively, any website (currently, skintriage.org) together with all associated webpages, subdomains, and successor URLs, app, portal, dashboard, and related digital tools, interfaces, and functionality through which Company makes the Services available.</p>
      <p><strong>1.17</strong> “Privacy Policy” means Company&apos;s privacy policy, as amended from time to time, and incorporated into these Terms by reference.</p>
      <p><strong>1.18</strong> “Secure Clinical Platform” means the HIPAA Vendor interface, Participating Provider system, or other secure third-party platform, portal, or technology through which medical intake, clinical submissions, PHI, or clinical communications are collected, transmitted, stored, processed, or made available in connection with Medical Services.</p>
      <p><strong>1.19</strong> “Services” means the consumer-facing, non-clinical portal, subscription, administrative, technology, access, support, and related services made available by Company through the Platform, or otherwise, excluding Medical Services.</p>
      <p><strong>1.20</strong> “Submission Credit” means a unit of access, submission, or use made available through the Services for pricing and service-administration purposes and does not refer to any Medical Services furnished by a Participating Provider.</p>
      <p><strong>1.21</strong> “Subscriber” means the individual who accesses, registers for, subscribes to, or uses the Services.</p>
      <p><strong>1.22</strong> “Subscriber Content” means any information, text, photographs, images, files, communications, submissions, profile information, payment information, Feedback, or other materials submitted, uploaded, posted, transmitted, or otherwise made available by or on behalf of Subscriber through or in connection with the Services. For clarity, Subscriber Content does not include PHI or other medical information submitted through a Secure Clinical Platform.</p>
      <p><strong>1.23</strong> “Subscription” means any paid access Plan, package, Submission Credit allotment, prepaid offering, recurring Plan, or other paid arrangement for access to or use of the Services, at the pricing, feature level, quantity, and scope then made available by Company.</p>
      <p><strong>1.24</strong> “Subscription Term” means the period during which Subscriber&apos;s applicable Subscription, Plan, package, prepaid offering, or other paid access arrangement remains active, including any initial term and any renewal, continuation, or subsequent paid access period, if applicable.</p>
      <p><strong>1.25</strong> “Terms” means these Terms of Service, as amended from time to time.</p>
      <p><strong>1.26</strong> “Third-Party Services” means any third-party products, services, software, tools, platforms, vendors, payment processors, hosting providers, messaging providers, analytics providers, support providers, security providers, or other third-party services used in connection with the Services.</p>

      <h2>2. Nature of the Services.</h2>
      <p><strong>2.1 Scope of Company Services.</strong> The Services are a non-clinical technology platform through which independent Participating Providers may make themselves available, together with related account registration, subscription administration, customer support, Platform access, and other non-clinical administrative or operational functionality. Company may modify, update, suspend, or discontinue any aspect of the Services at any time, in its discretion, with or without notice, subject to Applicable Law.</p>
      <p><strong>2.2 No Guarantee of Availability or Results.</strong> Company does not guarantee that any particular Participating Provider will be available to any Subscriber, that any submission will be reviewed, or that use of the Services will result in any consultation, screening, clinical impression, treatment, follow-up, or other particular outcome.</p>
      <p><strong>2.3 Not for Emergencies.</strong> The Services are not intended for emergencies or urgent medical conditions. If you believe you may be experiencing a medical emergency or require urgent medical attention, call 911 immediately or seek immediate in-person medical care.</p>

      <h2>3. Participating Providers; No Provider-Patient Relationship with Company.</h2>
      <p><strong>3.1 Independent Participating Providers.</strong> Participating Providers are independent healthcare providers or provider groups and are not employees, agents, partners, or representatives of Company for purposes of furnishing Medical Services.</p>
      <p><strong>3.2 No Provider-Patient Relationship with Company.</strong> Your use of the Services does not create any physician-patient, provider-patient, clinician-patient, or other healthcare-provider relationship between you and Company.</p>
      <p><strong>3.3 Relationship with Participating Providers.</strong> Any provider-patient or similar clinical relationship is between you and the applicable Participating Provider, if and when established, and not with Company.</p>
      <p><strong>3.4 No Control Over Clinical Judgment.</strong> Participating Providers exercise independent medical judgment and are solely responsible for any Medical Services they furnish, including clinical review, assessments, communications, follow-up, referrals, clinical impressions, treatment recommendations, and compliance with Applicable Law.</p>

      <h2>4. Secure Clinical Platform; Medical Intake and Clinical Communications.</h2>
      <p><strong>4.1 Secure Clinical Platform.</strong> Certain aspects of Medical Services will be facilitated through a Secure Clinical Platform, and not through Company&apos;s own systems. To the extent Medical Services are made available, medical intake, clinical submissions, PHI, and clinical communications will be collected, transmitted, stored, processed, or made available through a Secure Clinical Platform or by the applicable Participating Provider, and not by Company.</p>
      <p><strong>4.2 Limited Company Role.</strong> Company&apos;s role with respect to any Secure Clinical Platform is limited to the non-clinical operation of the Services. The applicable Participating Provider is solely responsible for any Medical Services and for related clinical decisions and communications.</p>
      <p><strong>4.3 Restriction on Transmission of PHI.</strong> Subscriber shall not submit, send, upload, transmit, or otherwise provide to Company, through Company&apos;s own systems or channels, any photographs, images, symptom information, health information, medical history, treatment information, Protected Health Information, or other medical or clinical information. Any such information must be submitted only through the applicable Secure Clinical Platform or directly to the applicable Participating Provider, as instructed. If Subscriber sends or attempts to send any such information to Company through Company&apos;s website, app, email, text message, customer support, chat, portal messaging, or any other Company-controlled channel, Company may, without undertaking any duty to review the same, delete, disregard, refuse to accept, or direct Subscriber to resubmit such information through the Secure Clinical Platform or to the applicable Participating Provider.</p>

      <h2>5. Eligibility; Account Registration; Account Security.</h2>
      <p><strong>5.1 Eligibility.</strong> The Services are offered only to individuals who are at least eighteen (18) years of age and are legally capable of entering into a binding agreement. By creating an Account, purchasing a Subscription, or otherwise accessing or using the Services, you represent and warrant that you meet these requirements.</p>
      <p><strong>5.2 Account Registration; Accuracy of Information.</strong> To access or use certain aspects of the Services, you may be required to create an Account and provide registration, billing, payment, or other information. You agree to provide information that is accurate, current, and complete, and to update such information as necessary to keep it accurate, current, and complete.</p>
      <p><strong>5.3 Account Use; Credentials.</strong> You are responsible for maintaining the confidentiality of your Credentials and for all access to or use of your Account, whether or not authorized by you. You shall not share, transfer, sell, assign, or permit any other person to use your Account or Credentials.</p>
      <p><strong>5.4 Unauthorized Access.</strong> You shall promptly notify Company of any actual or suspected unauthorized access to or use of your Account or Credentials or any other actual or suspected security breach relating to the Services. Company shall not be liable for any loss or damage arising from your failure to safeguard your Account or Credentials.</p>
      <p><strong>5.5 Suspension or Disabling of Account.</strong> Company may suspend, restrict, disable, or terminate your Account, in whole or in part, at any time in its discretion, with or without notice, if Company believes that you have violated these Terms, that your Account may be compromised, that any information provided by you is inaccurate, incomplete, or misleading, that payment is overdue or unsuccessful, or that such action is otherwise necessary to protect the Services, Company, Participating Providers, or other persons or entities.</p>

      <h2>6. Subscription; Fees; Billing; Automatic Renewal.</h2>
      <p><strong>6.1 Paid Access.</strong> Certain aspects of the Services may require Subscriber to purchase a Subscription or otherwise pay applicable Fees. Company may offer the Services on a Submission Credit, bundled, prepaid, subscription, recurring, usage-based, or other pricing basis, as described on the Platform from time to time.</p>
      <p><strong>6.2 Fees.</strong> Subscriber shall pay all Fees applicable to Subscriber&apos;s access to or use of the Services at the rates, in the amounts, and on the terms then made available by Company on the Platform or otherwise presented to Subscriber at the time of purchase. All Fees are stated and payable in United States Dollars unless otherwise expressly stated by Company.</p>
      <p><strong>6.3 Authorization to Charge.</strong> By purchasing a Subscription or otherwise paying for access to the Services, Subscriber authorizes Company and its payment processors to charge Subscriber&apos;s Authorized Payment Method for all applicable Fees, including one-time Fees, recurring Fees, Submission Credit Fees, usage-based charges, and any applicable taxes or similar charges.</p>
      <p><strong>6.4 Billing; Payment Terms.</strong> Fees shall be charged in advance, at the beginning of the applicable Billing Cycle or at the time of purchase, as applicable, unless otherwise expressly stated by Company. Subscriber shall maintain a valid Authorized Payment Method and accurate billing information at all times. If any charge is declined, reversed, refunded, disputed, or otherwise unsuccessful, Company may suspend or limit access to the Services until all outstanding amounts are paid in full.</p>
      <p><strong>6.5 Automatic Renewal.</strong> To the extent Subscriber enrolls in a Subscription, Plan, or other paid access arrangement that renews automatically, such Subscription, Plan, or arrangement shall renew automatically for successive Subscription Terms unless Subscriber cancels before the next renewal date in accordance with these Terms or the applicable cancellation process made available by Company. Subscriber authorizes Company and its payment processors to charge the Authorized Payment Method for each renewal term unless and until the applicable Subscription, Plan, or arrangement is canceled.</p>
      <p><strong>6.6 Fee Changes.</strong> Company may change its Fees, pricing structure, Plans, Submission Credit allotments, package structure, or other paid access terms from time to time. Any such change shall take effect at the time stated by Company and, for any automatically renewing Subscription or Plan, shall apply beginning with the next Subscription Term unless otherwise stated.</p>
      <p><strong>6.7 Taxes.</strong> Subscriber is responsible for all sales, use, excise, and other similar taxes, duties, or governmental charges imposed with respect to the Fees or Subscriber&apos;s purchase or use of the Services, excluding taxes imposed on Company&apos;s net income.</p>
      <p><strong>6.8 No Refunds.</strong> Except as otherwise expressly stated in these Terms, on the Platform, or as required pursuant to Applicable Law, Fees are non-refundable.</p>

      <h2>7. Cancellation; Suspension; Termination; No Refunds in Certain Circumstances.</h2>
      <p><strong>7.1 Cancellation by Subscriber.</strong> Subscriber may cancel a Subscription at any time through the Platform or by any other cancellation method then made available by Company. Unless otherwise expressly stated by Company, cancellation will take effect at the end of the then-current Subscription Term, and Subscriber will retain access to the applicable Services until the end of that Subscription Term.</p>
      <p><strong>7.2 No Refunds Upon Cancellation.</strong> Except as otherwise expressly stated in these Terms, on the Platform, or as required pursuant to Applicable Law, cancellation of a Subscription does not entitle Subscriber to any refund or credit for any Fees previously paid.</p>
      <p><strong>7.3 Suspension or Termination by Company.</strong> Company may suspend, restrict, disable, or terminate Subscriber&apos;s access to all or any part of the Services, any Account, or any Subscription, with or without notice, if Company determines, in its discretion, that: (a) Subscriber has violated these Terms; (b) Subscriber has abused, misused, interfered with, or attempted to improperly use the Services; (c) Subscriber has engaged in abusive, harassing, threatening, fraudulent, deceptive, unlawful, or inappropriate conduct toward Company, any Participating Provider, any HIPAA Vendor, or any of their respective personnel; (d) any information provided by Subscriber is inaccurate, incomplete, or misleading; (e) any payment is overdue, declined, reversed, refunded, disputed, or otherwise unsuccessful; or (f) such action is reasonably necessary to protect the Services, Company, Participating Providers, any HIPAA Vendor, or any other person or entity.</p>
      <p><strong>7.4 Effect of Suspension or Termination.</strong> Upon any suspension or termination pursuant to this Section 7, Subscriber&apos;s right to access or use the affected Services may immediately cease, in whole or in part, and Company may disable Subscriber&apos;s Account or access credentials accordingly.</p>
      <p><strong>7.5 No Refunds for Suspension or Termination Based on Misconduct or Breach.</strong> If Company suspends or terminates Subscriber&apos;s access to the Services, any Account, or any Subscription based on Subscriber&apos;s breach of these Terms or conduct described in Section 7.3, Subscriber will not be entitled to any refund, credit, or prorated return of Fees, except to the extent required pursuant to Applicable Law.</p>
      <p><strong>7.6 Refunds for Certain Third-Party Removal Requests.</strong> Notwithstanding the foregoing, if Company suspends or terminates Subscriber&apos;s access to a paid Subscription solely in reliance on a request or instruction described in Section 8.5, and Subscriber has not otherwise breached these Terms, Company may, in its discretion or if required pursuant to Applicable Law, provide a prorated refund or credit for the unused portion of the then-current Subscription Term or unused prepaid Fees, as applicable.</p>
      <p><strong>7.7 Company Rights Cumulative.</strong> Company&apos;s rights pursuant to this Section 7 are in addition to, and not in lieu of, any other rights or remedies available pursuant to these Terms or Applicable Law.</p>

      <h2>8. Subscriber Content; Submissions; Company Rights.</h2>
      <p><strong>8.1 Subscriber Responsibility.</strong> Subscriber is solely responsible for Subscriber&apos;s use of the Services, for all Subscriber Content submitted by or on behalf of Subscriber through or in connection with the Services, and for Subscriber&apos;s conduct in connection with the Services, any Secure Clinical Platform, and any interaction with Company, any Participating Provider, any HIPAA Vendor, or any of their respective personnel.</p>
      <p><strong>8.2 Rights, Authority, and Accuracy.</strong> Subscriber represents and warrants that Subscriber owns or controls all rights necessary to submit Subscriber Content in connection with the Services and that such submission, use, and transmission of Subscriber Content as contemplated by these Terms will not violate Applicable Law or infringe, misappropriate, or otherwise violate any third-party right. Subscriber further represents and warrants that all information and materials submitted by or on behalf of Subscriber in connection with the Services are, to Subscriber&apos;s knowledge, accurate, current, complete, and not misleading.</p>
      <p><strong>8.3 Materials Submitted through a Secure Clinical Platform.</strong> Photographs, images, PHI, medical information, and other materials submitted through a Secure Clinical Platform are not submitted to Company through Company&apos;s own systems. Company does not undertake to review such materials.</p>
      <p><strong>8.4 Prohibited Conduct.</strong> Subscriber shall not, in connection with the Services, any Secure Clinical Platform, or any interaction arising from or relating to the Services: (a) submit or transmit any false, deceptive, fraudulent, misleading, unlawful, threatening, harassing, abusive, obscene, or otherwise inappropriate information, images, or other materials; (b) impersonate any person or misrepresent Subscriber&apos;s identity or authority; (c) submit materials that Subscriber is not legally permitted to submit; (d) interfere with, disrupt, misuse, or attempt to gain unauthorized access to the Services, any Account, any Secure Clinical Platform, or any related systems or credentials; (e) engage in abusive, harassing, threatening, fraudulent, deceptive, unlawful, or inappropriate conduct toward Company, any Participating Provider, any HIPAA Vendor, or any of their respective personnel; (f) use the Services in any manner that violates these Terms or Applicable Law; or (g) submit, send, upload, or transmit to Company through Company&apos;s own systems or channels any photographs, images, symptom information, health information, medical history, Protected Health Information, or other medical or clinical information, except through the applicable Secure Clinical Platform or directly to the applicable Participating Provider as instructed.</p>
      <p><strong>8.5 Company Action Based on Provider or Platform Request.</strong> Subject to Section 7.6, Company may suspend, restrict, disable, or terminate Subscriber&apos;s access to all or any part of the Services, or remove or disable Subscriber Content from the Services, if Company receives a request or instruction to do so from a Participating Provider, a HIPAA Vendor, or another operator of a Secure Clinical Platform. Company may act on such request or instruction without reviewing any underlying materials and without requesting or receiving the basis for the same.</p>
      <p><strong>8.6 Company Rights Regarding Subscriber Content.</strong> Company may review, reject, remove, disable access to, or refuse to accept any Subscriber Content submitted to or through the Services, in whole or in part, at any time in its discretion, with or without notice, if Company believes such Subscriber Content may violate these Terms, create risk to the Services, Company, any Participating Provider, any HIPAA Vendor, or any other person or entity, or otherwise be inappropriate in connection with the Services.</p>
      <p><strong>8.7 No Obligation to Preserve Subscriber Content.</strong> Company has no obligation to preserve, retain, or make available any Subscriber Content except as required pursuant to Applicable Law or as otherwise expressly stated by Company.</p>

      <h2>9. Intellectual Property; Limited License; Feedback.</h2>
      <p><strong>9.1 Company Content.</strong> The Services and all Company Content are owned by Company, its licensors, or other providers and are protected by copyright, trademark, trade secret, and other intellectual property or proprietary rights laws. Except for the limited rights expressly granted pursuant to these Terms, no right, title, or interest in or to the Services or any Company Content is granted, assigned, or transferred to Subscriber.</p>
      <p><strong>9.2 Limited License to Subscriber.</strong> Subject to Subscriber&apos;s compliance with these Terms, Company grants Subscriber a limited, non-exclusive, non-transferable, non-sublicensable, revocable license during the applicable Subscription Term to access and use the Services and Company Content solely for Subscriber&apos;s personal, non-commercial use in connection with the Services.</p>
      <p><strong>9.3 Restrictions.</strong> Subscriber shall not, and shall not permit any third party to: (a) copy, reproduce, modify, distribute, display, perform, republish, transmit, create derivative works from, or otherwise exploit the Services or any Company Content, except as expressly permitted by these Terms; (b) reverse engineer, decompile, disassemble, decode, or otherwise attempt to derive the source code, object code, structure, sequence, organization, or underlying ideas of the Services, except to the extent such restriction is prohibited pursuant to Applicable Law; (c) remove, alter, or obscure any copyright, trademark, or other proprietary rights notice appearing in or on the Services or any Company Content; (d) use the Services or any Company Content for any commercial purpose or for the benefit of any third party; or (e) access or use the Services in any manner that violates these Terms or Applicable Law.</p>
      <p><strong>9.4 Subscriber Content License.</strong> Subscriber hereby grants Company a non-exclusive, worldwide, royalty-free license to use, host, store, reproduce, transmit, display, modify, and otherwise process Subscriber Content solely as reasonably necessary to operate, provide, maintain, support, and improve the Services, to communicate with Subscriber regarding the Services, to enforce these Terms, and to comply with Applicable Law. For the avoidance of doubt, the license granted herein does not apply to PHI or any medical information which is not Subscriber Content and is not licensed hereunder.</p>
      <p><strong>9.5 Feedback.</strong> If Subscriber provides any Feedback, Subscriber grants Company a non-exclusive, worldwide, perpetual, irrevocable, royalty-free, fully paid-up right and license to use, reproduce, modify, adapt, distribute, display, perform, and otherwise exploit such Feedback for any lawful purpose, without compensation, attribution, or obligation to Subscriber.</p>

      <h2>10. Privacy; Data Practices; Third-Party Services.</h2>
      <p><strong>10.1 Privacy Policy.</strong> Company&apos;s collection, use, disclosure, and other processing of information in connection with the Services is described in the Privacy Policy, which is incorporated into these Terms by reference.</p>
      <p><strong>10.2 Company-Side Information.</strong> In connection with the Services, Company may collect, receive, use, store, and disclose Non-Clinical Information as described in these Terms and the Privacy Policy.</p>
      <p><strong>10.3 Secure Clinical Platform and Medical Information.</strong> Medical intake, clinical submissions, PHI, and clinical communications will be collected, transmitted, stored, processed, or made available through a Secure Clinical Platform or by the applicable Participating Provider, and not through Company&apos;s own systems.</p>
      <p><strong>10.4 Third-Party Services.</strong> The Services may involve or interoperate with Third-Party Services, including payment processors, hosting providers, messaging providers, analytics providers, security providers, HIPAA Vendors, and other third-party vendors. Company is not responsible for the acts, omissions, technology, content, or data practices of Third-Party Services, except as required pursuant to Applicable Law.</p>
      <p><strong>10.5 Consent to Data Practices.</strong> By accessing or using the Services, Subscriber acknowledges the Privacy Policy and consents to Company&apos;s handling of information as described in these Terms and the Privacy Policy.</p>

      <h2>11. Communications; Electronic Consent.</h2>
      <p><strong>11.1 Electronic Communications.</strong> Subscriber consents to receive Communications from Company electronically, including by email, text message, push notification, in-app message, portal message, or other electronic means made available through or in connection with the Services.</p>
      <p><strong>11.2 Effect of Electronic Communications.</strong> Subscriber agrees that all agreements, notices, disclosures, updates, records, and other Communications that Company provides electronically satisfy any legal requirement that such communications be in writing, to the fullest extent permitted pursuant to Applicable Law.</p>
      <p><strong>11.3 Contact Information.</strong> Subscriber shall provide accurate and current contact information and shall promptly update such information as necessary. Subscriber is solely responsible for any failure to receive Communications due to inaccurate, outdated, blocked, or unavailable contact information or communication settings.</p>
      <p><strong>11.4 Service-Related Communications.</strong> Subscriber acknowledges that certain Communications are necessary for the operation, administration, security, support, or billing of the Services and may not be able to be opted out of as a condition of access to and use of the Services.</p>

      <h2>12. Service Availability; Modifications; Interruptions.</h2>
      <p><strong>12.1 Service Availability.</strong> Company will use reasonable efforts to make the Services available, but does not guarantee that the Services, or any portion thereof, will be available at all times or without interruption.</p>
      <p><strong>12.2 Modifications to the Services.</strong> Company may modify, update, enhance, suspend, discontinue, or remove any aspect of the Services, in whole or in part, at any time, with or without notice, subject to Applicable Law.</p>
      <p><strong>12.3 Interruptions and Downtime.</strong> Access to the Services may be interrupted, suspended, limited, delayed, or unavailable from time to time due to maintenance, repairs, updates, system changes, security events, technical issues, third-party service failures, internet or telecommunications issues, force majeure events, or other causes beyond Company&apos;s reasonable control.</p>

      <h2>13. Disclaimer of Warranties.</h2>
      <p>To the extent permissible by Applicable Law:</p>
      <p>(A) The Services, the Platform, the Website, the App, and all related content, functionality, communications, and materials made available by or on behalf of Company are provided on an “as is” and “as available” basis;</p>
      <p>(B) To the fullest extent permitted pursuant to Applicable Law, Company disclaims all representations and warranties of any kind, whether express, implied, statutory, or otherwise, including any warranties of merchantability, fitness for a particular purpose, title, non-infringement, accuracy, completeness, reliability, availability, security, or that the Services will be uninterrupted, error-free, or free of harmful components;</p>
      <p>(C) Without limiting the foregoing, Company does not warrant that: (a) the Services will meet Subscriber&apos;s requirements or expectations; (b) any Participating Provider will be available to any Subscriber; (c) any submission will be reviewed; or (d) use of the Services will result in any consultation, screening, clinical impression, treatment, follow-up, or other particular outcome; and</p>
      <p>(D) Company is not responsible for any services, content, technology, or data practices of any Participating Provider, HIPAA Vendor, Secure Clinical Platform, or other third-party service, and Company makes no warranty with respect to any of the foregoing.</p>

      <h2>14. Limitation of Liability.</h2>
      <p><strong>14.1 Limitation.</strong> To the fullest extent permitted by Applicable Law:</p>
      <p>
        (a) Company and its Affiliates, and their respective licensors, service providers, officers, directors, managers,
        members, employees, contractors, and agents shall not be liable for any indirect, incidental, consequential,
        special, exemplary, or punitive damages, or for any loss of profits, loss of revenue, loss of business, loss
        of goodwill, loss of data, or loss of use, arising out of or relating to these Terms or the Services, whether
        in contract, tort (including negligence), strict liability, or otherwise, even if advised of the possibility
        of such damages.
      </p>
      <p>
        (b) The aggregate liability of Company and its Affiliates, and their respective licensors, service providers,
        officers, directors, managers, members, employees, contractors, and agents, arising out of or relating to
        these Terms or the Services, whether in contract, tort (including negligence), strict liability, or otherwise,
        shall not exceed the total amount of Fees paid by Subscriber to Company for the Services during the twelve
        (12) months immediately preceding the event giving rise to the applicable claim.
      </p>
      <p>
        <strong>14.2 Third Party Disclaimer.</strong> Without limiting the foregoing, Company shall not be liable for
        any acts, omissions, services, content, decisions, communications, technology, or data practices of any
        Participating Provider, HIPAA Vendor, Secure Clinical Platform, or other third-party service.
      </p>

      <h2>15. Indemnification; Procedure.</h2>
      <p>
        <strong>15.1 Indemnification.</strong> Subscriber shall defend, indemnify, and hold harmless Company and its
        Affiliates, and their respective licensors, service providers, officers, directors, managers, members, employees,
        contractors, and agents, from and against any and all third-party claims, actions, demands, proceedings,
        liabilities, damages, judgments, settlements, losses, fines, penalties, costs, and expenses, including
        reasonable attorneys&apos; fees and costs, arising out of or relating to: (a) Subscriber&apos;s breach of these Terms;
        (b) Subscriber&apos;s misuse of the Services; (c) Subscriber Content or any other information, materials, or
        submissions provided by or on behalf of Subscriber; (d) Subscriber&apos;s violation of Applicable Law; (e)
        Subscriber&apos;s infringement, misappropriation, or other violation of any third-party right, including any
        intellectual property, privacy, publicity, or proprietary right; or (f) Subscriber&apos;s fraudulent, deceptive,
        abusive, threatening, harassing, unlawful, or otherwise inappropriate conduct in connection with the Services,
        any Secure Clinical Platform, or any interaction with Company, any Participating Provider, any HIPAA Vendor, or
        any of their respective personnel; provided, however, that Subscriber shall have no obligation to indemnify any
        indemnified party to the extent any claim, action, demand, proceeding, liability, damage, judgment, settlement,
        loss, fine, penalty, cost, or expense arises from such indemnified party&apos;s gross negligence, willful
        misconduct, or material breach of these Terms.
      </p>
      <p>
        <strong>15.2 Assumed Defense.</strong> Company may, at its option, assume the exclusive defense and control of
        any matter subject to indemnification pursuant to this Section 15, and Subscriber shall cooperate with Company
        in connection with the defense and resolution of such matter.
      </p>
      <p>
        <strong>15.3 No Settlement.</strong> Subscriber shall not settle any matter subject to indemnification pursuant to
        this Section 15 without Company&apos;s prior written consent if such settlement imposes any obligation on, or admits
        any wrongdoing by, Company or any other indemnified party.
      </p>

      <h2>16. Limitation on Time to Bring Claims.</h2>
      <p>
        To the fullest extent permitted pursuant to Applicable Law, any claim or cause of action arising out of or
        relating to these Terms or the Services must be commenced within one (1) year after the claim or cause of
        action accrues; otherwise, such claim or cause of action is permanently barred.
      </p>

      <h2>17. Governing Law; Venue; Arbitration; Class Action Waiver.</h2>
      <p>
        <strong>17.1 Governing Law.</strong> These Terms and all disputes, claims, actions, and proceedings arising out
        of or relating to these Terms or the Services, whether sounding in contract, tort, statute, or otherwise, shall
        be governed by and construed in accordance with the laws of the State of Florida, without regard to any
        conflict-of-laws principles that would require the application of the laws of another jurisdiction.
      </p>
      <p>
        <strong>17.2 Venue.</strong> If Section 17.3 does not apply, or if arbitration is unavailable or unenforceable,
        the exclusive venue for any action or proceeding arising out of or relating to these Terms or the Services shall
        be the state courts of Lee County, Florida, or, if federal jurisdiction exists, the United States District Court
        for the Middle District of Florida, Fort Myers Division. Subscriber irrevocably submits to the jurisdiction of
        such courts and waives any objection based on improper venue or forum non conveniens.
      </p>
      <p>
        <strong>17.3 Arbitration.</strong> Except to the extent prohibited by Applicable Law and subject to Section
        17.4, any dispute, claim, or controversy arising out of or relating to these Terms or the Services, including
        any dispute concerning the interpretation, applicability, enforceability, formation, breach, or termination of
        these Terms, shall be resolved by final and binding arbitration administered by the American Arbitration
        Association in Lee County, Florida, or such other location determined in accordance with the AAA Consumer
        Arbitration Rules, or such other location as the parties may agree in writing. Judgment on the award rendered
        by the arbitrator may be entered in any court having jurisdiction thereof.
      </p>
      <p>
        <strong>17.4 Right to Reject Arbitration After Arbitration Demand.</strong> If either Subscriber or Company
        elects to pursue arbitration pursuant to Section 17.3, the other party may reject arbitration by delivering
        written notice of that rejection within thirty (30) days after receiving (i) any written notice, demand letter,
        or communication threatening or invoking arbitration under Section 17.3, or (ii) a formal arbitration
        initiation filed with the American Arbitration Association or any other forum. Any such notice must clearly
        state that arbitration under Section 17.3 is rejected and must be delivered to the notice address or email
        designated for legal notices pursuant to these Terms, and will be effective only upon successful transmission
        or mailing. If arbitration is timely rejected pursuant to this Section 17.4, Section 17.3 shall not apply to
        that dispute, claim, or controversy, and the dispute, claim, or controversy may instead be pursued exclusively
        in accordance with Sections 17.1 and 17.2. Except as provided in the immediately preceding sentence, the
        remainder of this Section 17 shall remain in full force and effect to the fullest extent permitted by
        Applicable Law.
      </p>
      <p>
        <strong>17.5 Class Action and Representative Action Waiver.</strong> To the fullest extent permitted by
        Applicable Law, any dispute, claim, or controversy arising out of or relating to these Terms or the Services
        must be brought solely in an individual capacity and not as a plaintiff, claimant, or class member in any
        purported class, collective, consolidated, mass, representative, or private attorney general action or
        proceeding. Subscriber and Company each waive any right to participate in any class, collective, consolidated,
        mass, representative, or private attorney general action or proceeding arising out of or relating to these Terms
        or the Services, and no arbitrator or court shall have authority to hear or adjudicate any such action or
        proceeding on that basis. The validity, enforceability, and construction of Section 17.5 shall be determined
        independently of Sections 17.3 and 17.4, and, if either such Section is found by a court of competent
        jurisdiction to be invalid or unenforceable, such invalidity or unenforceability of Sections 17.3 or 17.4 shall
        not affect the validity or enforceability of this Section 17.5.
      </p>
      <p>
        <strong>17.6 Small Claims.</strong> Notwithstanding Section 17.3, either party may bring an individual action in
        small-claims court, provided the action remains in such court and is not removed or transferred.
      </p>
      <p>
        <strong>17.7 Survival of Dispute Provisions.</strong> This Section 17 shall survive any termination,
        cancellation, expiration, suspension, or other cessation of Subscriber&apos;s access to or use of the Services.
      </p>

      <h2>18. Force Majeure.</h2>
      <p>
        Company shall not be liable for any failure or delay in the performance of its obligations pursuant to these
        Terms, or for any interruption, suspension, limitation, degradation, or unavailability of the Services, to the
        extent caused by events or circumstances beyond Company&apos;s reasonable control, including acts of God, fire,
        flood, hurricane, earthquake, epidemic, pandemic, war, terrorism, civil unrest, labor disputes, interruption or
        failure of utilities, internet or telecommunications failures, cyberattacks, governmental actions, embargoes,
        failures or delays of third-party service providers, or other similar events or causes beyond Company&apos;s
        reasonable control.
      </p>

      <h2>19. Miscellaneous.</h2>
      <p>
        <strong>19.1 Modifications.</strong> Company may modify these Terms from time to time in its discretion. Any
        such modification shall be effective upon posting or such later date as may be stated by Company, and
        Subscriber&apos;s access to or use of the Services after such effective date constitutes acceptance of the modified
        Terms.
      </p>
      <p>
        <strong>19.2 Assignment.</strong> Subscriber may not assign, delegate, transfer, or otherwise convey any rights
        or obligations pursuant to these Terms without Company&apos;s prior written consent. Any purported assignment in
        violation of the foregoing shall be null and void. Company may assign, delegate, transfer, or otherwise convey
        these Terms, in whole or in part, without notice or consent.
      </p>
      <p>
        <strong>19.3 Waiver.</strong> No waiver by Company of any term, condition, or breach pursuant to these Terms
        shall be effective unless in writing and signed by Company. No waiver shall operate as a waiver of any other
        term, condition, or breach, whether of the same or a different nature, and no failure or delay by Company in
        exercising any right or remedy shall constitute a waiver thereof.
      </p>
      <p>
        <strong>19.4 Severability.</strong> If any provision of these Terms is held to be invalid, illegal, or
        unenforceable, in whole or in part, such provision shall be enforced to the maximum extent permitted pursuant
        to Applicable Law, and the remaining provisions shall remain in full force and effect.
      </p>
      <p>
        <strong>19.5 Entire Agreement.</strong> These Terms, together with the Privacy Policy and any other terms,
        policies, disclosures, or notices expressly incorporated herein by reference, constitute the entire agreement
        between Subscriber and Company with respect to the subject matter hereof and supersede all prior and
        contemporaneous understandings, agreements, representations, and warranties, whether written or oral, relating
        thereto.
      </p>
      <p>
        <strong>19.6 Contact Information.</strong> Questions, notices, requests, and other communications relating to
        the Services or these Terms may be directed to Company at the contact information made available on the Platform
        or, if applicable, by mail to Skin Triage, LLC, c/o Wyatt Aufdermaur LLC, 1905 Woodstock Rd., Building 500,
        Suite 5100, Roswell, Georgia 30075.
      </p>
      <p>
        <strong>19.7 Notices to Subscriber.</strong> Company may provide any notice to Subscriber pursuant to these
        Terms by email, posting on the Platform, in-app notice, text message, or any other contact method or electronic
        means made available by Subscriber or permitted pursuant to these Terms or Applicable Law, and such notice shall
        be effective upon sending or posting, as applicable.
      </p>
      <p>
        <strong>19.8 Notices to Company.</strong> Any legal notice required or permitted to be given to Company pursuant
        to these Terms must be in writing and delivered to the contact information designated by Company for such
        purpose. Subscriber acknowledges that customer support communications or general inquiries may not constitute
        effective legal notice to Company unless Company expressly states otherwise.
      </p>
      <p>
        By scrolling through these Terms and clicking “I Accept,” you acknowledge that you have read, understand, and
        agree to be bound by these Terms and our Privacy Policy. If you do not agree, you must not create an account,
        purchase a subscription, access, or use the Services.
      </p>
    </LegalLayout>
  );
};
