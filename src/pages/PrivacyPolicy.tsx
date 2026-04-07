import { Link } from 'react-router-dom';
import { Home, Shield } from 'lucide-react';

export default function PrivacyPolicy() {
  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-6 py-12">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 mb-8 transition-colors"
        >
          <Home className="w-4 h-4" />
          Back to Home
        </Link>

        <div className="bg-white rounded-lg shadow-sm p-8 md:p-12">
          <div className="flex items-center gap-3 mb-6">
            <Shield className="w-8 h-8 text-blue-600" />
            <h1 className="text-4xl font-bold text-gray-900">Privacy Policy</h1>
          </div>

          <p className="text-sm text-gray-600 mb-8">
            Last Updated: November 4, 2025
          </p>

          <div className="prose prose-gray max-w-none">
            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">1. Introduction</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                Scan2Tray, Inc. ("we," "us," "our") respects your privacy and is committed to protecting your personal data.
                This Privacy Policy explains how we collect, use, disclose, and safeguard your information when you use our Service.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">2. Information We Collect</h2>

              <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">2.1 Information You Provide</h3>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li><strong>Account Information:</strong> Name, email address, password, company name</li>
                <li><strong>Payment Information:</strong> Billing address, payment method (processed by Stripe)</li>
                <li><strong>Business Data:</strong> Orders, inventory items, customer names, tracking numbers, shipping information</li>
                <li><strong>Communications:</strong> Messages, support requests, feedback</li>
              </ul>

              <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">2.2 Automatically Collected Information</h3>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li><strong>Usage Data:</strong> Features used, pages visited, actions taken, time spent</li>
                <li><strong>Device Information:</strong> IP address, browser type, operating system, device identifiers</li>
                <li><strong>Log Data:</strong> Access times, error logs, performance metrics</li>
                <li><strong>Cookies and Similar Technologies:</strong> Session data, preferences, analytics</li>
              </ul>

              <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">2.3 Third-Party Information</h3>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li><strong>Integration Data:</strong> Information from connected services like Whatnot</li>
                <li><strong>Authentication:</strong> Profile information from social login providers</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">3. How We Use Your Information</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                We use your information for the following purposes:
              </p>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li><strong>Service Delivery:</strong> Provide, maintain, and improve the Service</li>
                <li><strong>Account Management:</strong> Create and manage your account, process subscriptions</li>
                <li><strong>Communication:</strong> Send service updates, security alerts, support responses</li>
                <li><strong>Analytics:</strong> Understand usage patterns, improve features, optimize performance</li>
                <li><strong>Marketing:</strong> Send promotional materials (with your consent)</li>
                <li><strong>Security:</strong> Detect fraud, prevent abuse, ensure platform security</li>
                <li><strong>Legal Compliance:</strong> Comply with legal obligations, enforce terms</li>
                <li><strong>Business Operations:</strong> Process payments, provide customer support</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">4. Legal Basis for Processing (GDPR)</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                For users in the European Economic Area (EEA), we process your data based on:
              </p>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li><strong>Contract Performance:</strong> Processing necessary to provide the Service</li>
                <li><strong>Consent:</strong> You have given clear consent for specific purposes</li>
                <li><strong>Legitimate Interests:</strong> Our business interests that don't override your rights</li>
                <li><strong>Legal Obligation:</strong> Required to comply with legal requirements</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">5. Information Sharing and Disclosure</h2>

              <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">5.1 We Share Information With:</h3>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li><strong>Service Providers:</strong> Cloud hosting (Supabase), payment processing (Stripe), email delivery, analytics</li>
                <li><strong>Business Partners:</strong> Integration partners like Whatnot (with your permission)</li>
                <li><strong>Team Members:</strong> Other users in your organization with appropriate access</li>
                <li><strong>Legal Requirements:</strong> When required by law or to protect rights and safety</li>
                <li><strong>Business Transfers:</strong> In connection with mergers, acquisitions, or asset sales</li>
              </ul>

              <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">5.2 We Do Not:</h3>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li>Sell your personal data to third parties</li>
                <li>Share your data for advertising purposes</li>
                <li>Use your business data to compete with you</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">6. Data Security</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                We implement industry-standard security measures:
              </p>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li><strong>Encryption:</strong> Data encrypted in transit (TLS) and at rest (AES-256)</li>
                <li><strong>Access Controls:</strong> Role-based access, multi-factor authentication</li>
                <li><strong>Infrastructure:</strong> Secure cloud hosting with regular backups</li>
                <li><strong>Monitoring:</strong> 24/7 security monitoring and incident response</li>
                <li><strong>Audits:</strong> Regular security assessments and penetration testing</li>
              </ul>
              <p className="text-gray-700 leading-relaxed mb-4">
                However, no method of transmission or storage is 100% secure. We cannot guarantee absolute security.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">7. Data Retention</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                We retain your information for as long as:
              </p>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li>Your account is active</li>
                <li>Needed to provide the Service</li>
                <li>Required by legal obligations</li>
                <li>Necessary to resolve disputes or enforce agreements</li>
              </ul>
              <p className="text-gray-700 leading-relaxed mb-4">
                After account deletion, we retain data for 30 days for recovery purposes, then permanently delete it unless
                legally required to retain it longer.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">8. Your Privacy Rights</h2>

              <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">8.1 All Users Have the Right To:</h3>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li><strong>Access:</strong> Request a copy of your personal data</li>
                <li><strong>Correction:</strong> Update or correct inaccurate information</li>
                <li><strong>Deletion:</strong> Request deletion of your personal data</li>
                <li><strong>Opt-Out:</strong> Unsubscribe from marketing communications</li>
              </ul>

              <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">8.2 GDPR Rights (EEA Users):</h3>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li><strong>Portability:</strong> Receive your data in a machine-readable format</li>
                <li><strong>Restriction:</strong> Restrict processing in certain circumstances</li>
                <li><strong>Objection:</strong> Object to processing based on legitimate interests</li>
                <li><strong>Withdraw Consent:</strong> Withdraw consent for consent-based processing</li>
                <li><strong>Lodge Complaint:</strong> File a complaint with a supervisory authority</li>
              </ul>

              <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">8.3 CCPA Rights (California Users):</h3>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li><strong>Know:</strong> Know what personal information is collected</li>
                <li><strong>Delete:</strong> Request deletion of personal information</li>
                <li><strong>Opt-Out:</strong> Opt-out of the sale of personal information (we don't sell data)</li>
                <li><strong>Non-Discrimination:</strong> Equal service regardless of exercising rights</li>
              </ul>

              <p className="text-gray-700 leading-relaxed mb-4 mt-6">
                To exercise these rights, contact us at <a href="mailto:hello@scan2tray.com" className="text-blue-600 hover:text-blue-700">hello@scan2tray.com</a> or
                use the data management tools in your account settings.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">9. Cookies and Tracking</h2>

              <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">9.1 Types of Cookies We Use:</h3>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li><strong>Essential Cookies:</strong> Required for the Service to function (authentication, security)</li>
                <li><strong>Functional Cookies:</strong> Remember your preferences and settings</li>
                <li><strong>Analytics Cookies:</strong> Help us understand usage and improve the Service</li>
                <li><strong>Performance Cookies:</strong> Monitor performance and optimize user experience</li>
              </ul>

              <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">9.2 Managing Cookies:</h3>
              <p className="text-gray-700 leading-relaxed mb-4">
                You can control cookies through your browser settings. Note that disabling essential cookies may affect Service functionality.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">10. International Data Transfers</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                Your information may be transferred to and processed in countries other than your own. We ensure adequate
                protection through:
              </p>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li>Standard Contractual Clauses approved by the European Commission</li>
                <li>Compliance with GDPR requirements for international transfers</li>
                <li>Use of service providers with appropriate data protection certifications</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">11. Children's Privacy</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                Our Service is not intended for users under 18 years of age. We do not knowingly collect information from
                children. If we discover we have collected data from a child, we will delete it immediately.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">12. Third-Party Links</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                The Service may contain links to third-party websites. We are not responsible for their privacy practices.
                We encourage you to review their privacy policies.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">13. Data Breach Notification</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                In the event of a data breach that poses a risk to your rights and freedoms, we will notify you and
                relevant authorities within 72 hours as required by law.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">14. Changes to This Privacy Policy</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                We may update this Privacy Policy from time to time. We will notify you of material changes via email or
                through the Service. The "Last Updated" date will reflect the most recent version.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">15. Contact Us</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                For questions about this Privacy Policy or to exercise your privacy rights:
              </p>
              <div className="bg-gray-50 rounded-lg p-4 mt-4">
                <p className="text-gray-700">
                  <strong>Email:</strong> hello@scan2tray.com<br />
                  <strong>Data Protection Officer:</strong> hello@scan2tray.com<br />
                  <strong>Address:</strong> Scan2Tray, Inc., 123 Commerce Street, Suite 100, Dover, DE 19901
                </p>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">16. Additional Information for EEA Users</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>Data Controller:</strong> Scan2Tray, Inc. is the data controller for your personal information.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>EU Representative:</strong> For users in the European Union, you can contact our EU representative
                at hello@scan2tray.com
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>Supervisory Authority:</strong> You have the right to lodge a complaint with your local data
                protection authority if you believe we have violated your privacy rights.
              </p>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
