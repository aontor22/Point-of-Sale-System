import React, { useEffect } from "react";
import { Link } from "react-router-dom";
import zensoftLogo from "@/assets/image.png";

// Public service notices. The service operator must review these against actual
// processing, retention, support and contractual arrangements before publication.
const privacy = [
  ["About this notice", "Zensoft POS is a business management application for sales, inventory, purchasing, finance, personnel and reporting. This notice describes the application and its optional outgoing email integration. Company administrators manage access to their company records."],
  ["Information processed", "Depending on the features used, the service processes account and contact details, role and session information, business transaction records, product and inventory records, customer and supplier details, employee and attendance records, uploaded files, settings, audit records and technical diagnostics. Browser storage and cookies may hold session information, preferences and offline work. Website analytics or social tracking may operate if configured by the service operator."],
  ["Purposes and access", "Information is processed to provide requested business functions, manage accounts and permissions, deliver operational communications, troubleshoot problems, secure the service and support backup and recovery. Company records are subject to application access controls. Administrators and authorized support personnel may access information when necessary for their duties."],
  ["Google Gmail API access", "The optional Gmail API transport requests only https://www.googleapis.com/auth/gmail.send (gmail.send) to send outgoing email from a Google account explicitly authorized by its owner. It does not request permission to read, search, modify or delete mailbox contents, retrieve contacts or access Google Drive. The configured sender address and OAuth client credentials and refresh token are provided by the service operator. For delivery the backend handles sender and recipient addresses, subject, message content and a short-lived access token. In test-only mode, the message is fixed synthetic text and is sent only to the configured sender. If separately enabled, operational delivery can send application-generated payment reminders to their intended recipients."],
  ["Google data use and sharing", "The server exchanges the configured refresh token with Google for an access token and submits the composed email through the Gmail API over HTTPS. The access token and Gmail message identifier are used for authentication and the result of delivery. The message is transmitted to Google and the intended recipient; Google may retain a sent copy under the sending account’s settings. Render hosts the backend that performs this exchange. The Gmail integration does not use Google user data for advertising, sale, profiling, AI training or unrelated purposes. Google user data is used only to provide the authorized outgoing email functionality. Zensoft POS will adhere to the Google API Services User Data Policy, including applicable Limited Use requirements."],
  ["Storage, protection and service providers", "The OAuth client secret and refresh token for this integration are configured in protected backend environment variables, not in browser settings or the application’s company database. Access tokens are obtained for sending and are not intentionally persisted by the Gmail transport. The transport does not store a copy of the Gmail inbox or create a mailbox archive. Application records may be stored in PostgreSQL; media and stored application backups may be handled by Cloudinary. Render and Vercel provide backend and frontend hosting. Application security controls and HTTPS help protect information; no system can guarantee absolute security. Access to the server configuration must be limited to authorized operators."],
  ["Retention and deletion", "The configured sender credentials remain in the backend environment until the operator removes or replaces them; short-lived access tokens are used for the delivery request. Google and recipients may retain delivered messages under their own settings. Business records, audit records and application backups are retained according to operational settings and applicable record-keeping obligations, and there is no universal fixed retention period stated here. For access, correction or deletion requests, contact the service operator using the privacy contact below. The operator must verify the request, identify eligible records and any required retention, arrange removal of eligible data and explain any limits, including backups or copies held by others. Account deactivation alone does not erase business records. The operator can disable Gmail delivery and remove stored OAuth credentials on request; previously delivered messages are not recalled by revocation."],
  ["Managing Google access", "The authorizing account owner can revoke Zensoft POS access in Google Account third-party connections (linked below). To discontinue the integration, the operator can disable Gmail delivery and remove the configured OAuth credentials from the backend. Revocation does not recall messages already delivered."],
  ["Contact and updates", "For privacy questions, access, correction or deletion requests, email udoychowdhury90413@gmail.com or contact your company administrator. Do not send passwords, tokens or confidential business records in an initial request. Material changes to processing should be reflected in this notice before the new use begins."],
];

const terms = [
  ["Service and scope", "Zensoft POS provides tools for business operations, including sales, inventory, purchasing, finance, personnel and reporting. Available functions may depend on the company's configuration, permissions and subscription. These terms describe use of the application; any separately agreed commercial terms must be reviewed with the service operator."],
  ["Authorized use", "Use only accounts and company records you are authorized to access. Protect login credentials, report suspected unauthorized access and do not attempt to bypass permissions, interfere with the service or upload unlawful or malicious material."],
  ["Business records", "Company administrators are responsible for the accuracy and lawful handling of records they enter or import, their users' permissions and appropriate retention. Review reports and financial outputs before relying on them for business decisions. Maintain appropriate backup and recovery arrangements."],
  ["Email integrations", "Connect an outgoing email account only with its owner’s authorization. Send communications only for legitimate, authorized business purposes and to intended recipients. Do not use the service for spam, misleading messages, harassment or unlawful content. The Gmail integration is for operational text and email delivery, not AI image generation. Use of the service for non-consensual intimate imagery is prohibited. Google services remain subject to Google’s applicable terms and policies. See the Privacy Policy for details about Google access and how to disconnect it."],
  ["Availability and changes", "Service availability can depend on hosting, network connectivity, external providers and maintenance. Features and integrations may be updated or become unavailable. Review service configuration and backup procedures before relying on an integration for critical operations."],
  ["Support and account requests", "Contact your company administrator or email udoychowdhury90413@gmail.com for assistance, account changes and privacy requests. Applicable agreements and law govern any subscription, cancellation, liability or dispute terms not specified here."],
];

export default function LegalPage({ kind }) {
  const isPrivacy = kind === "privacy";
  const title = isPrivacy ? "Privacy Policy" : "Terms of Service";
  const sections = isPrivacy ? privacy : terms;
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} | Zensoft POS`;
    window.scrollTo(0, 0);
    return () => { document.title = previous; };
  }, [title]);

  return (
    <div data-no-translate className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <nav aria-label="Legal navigation" className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-4 px-5 py-4">
          <Link to="/" className="flex items-center gap-3 font-bold text-slate-900">
            <img src={zensoftLogo} alt="" className="h-10 w-10 object-contain" /> Zensoft POS
          </Link>
          <div className="flex flex-wrap gap-4 text-sm font-medium">
            <Link to="/" className="text-blue-700 hover:underline">Home</Link>
            <Link to={isPrivacy ? "/terms-of-service" : "/privacy-policy"} className="text-blue-700 hover:underline">{isPrivacy ? "Terms of Service" : "Privacy Policy"}</Link>
          </div>
        </nav>
      </header>
      <main className="mx-auto max-w-5xl px-5 py-8 sm:py-12">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
          <p className="text-sm font-semibold text-blue-700">ZENSOFT POS</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
          <p className="mt-2 text-sm text-slate-500">Last updated: December 10, 2026</p>
          <div className="mt-8 space-y-7">
            {sections.map(([heading, content]) => (
              <section key={heading}>
                <h2 className="text-xl font-semibold">{heading}</h2>
                <p className="mt-2 break-words text-base leading-7 text-slate-700">{content}</p>
              </section>
            ))}
          </div>
          <p className="mt-8 text-sm">Support and privacy contact: <a className="text-blue-700 underline" href="mailto:udoychowdhury90413@gmail.com">udoychowdhury90413@gmail.com</a></p>
          {isPrivacy ? (
            <div className="mt-8 flex flex-col items-start gap-3 text-sm text-blue-700">
              <a className="underline" href="https://developers.google.com/terms/api-services-user-data-policy">Google API Services User Data Policy</a>
              <a className="underline" href="https://myaccount.google.com/connections">Manage Google third-party connections</a>
            </div>
          ) : <Link className="mt-8 inline-block text-sm text-blue-700 underline" to="/privacy-policy">Read our Privacy Policy</Link>}
        </article>
      </main>
      <footer className="mx-auto max-w-5xl px-5 pb-8 text-sm text-slate-600">Zensoft POS · <Link to="/" className="text-blue-700 underline">Return to homepage</Link></footer>
    </div>
  );
}
