import { Link } from 'react-router-dom';
import { Home, FileText } from 'lucide-react';

export default function TermsOfService() {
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
            <FileText className="w-8 h-8 text-blue-600" />
            <h1 className="text-4xl font-bold text-gray-900">Terms of Service</h1>
          </div>

          <p className="text-sm text-gray-600 mb-8">
            Last Updated: November 4, 2025
          </p>

          <div className="prose prose-gray max-w-none">
            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">1. Agreement to Terms</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                By accessing or using Scan2Tray ("Service"), you agree to be bound by these Terms of Service ("Terms").
                If you do not agree to these Terms, you may not access or use the Service.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">2. Description of Service</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                Scan2Tray provides inventory management, order processing, and shipping workflow tools for e-commerce sellers.
                The Service includes barcode scanning, order tracking, box management, and integration with platforms like Whatnot.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">3. User Accounts</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                You are responsible for:
              </p>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li>Maintaining the confidentiality of your account credentials</li>
                <li>All activities that occur under your account</li>
                <li>Notifying us immediately of any unauthorized access</li>
                <li>Ensuring your account information is accurate and current</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">4. Subscription and Billing</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>4.1 Subscription Plans:</strong> We offer various subscription tiers with different features and usage limits.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>4.2 Billing:</strong> Subscriptions are billed monthly or annually in advance. Payment is processed through Stripe.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>4.3 Auto-Renewal:</strong> Subscriptions automatically renew unless cancelled before the renewal date.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>4.4 Price Changes:</strong> We may change subscription prices with 30 days notice. Changes apply to subsequent billing periods.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">5. Cancellation and Refunds</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>5.1 Cancellation:</strong> You may cancel your subscription at any time through your account settings.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>5.2 Effect of Cancellation:</strong> Upon cancellation, you retain access until the end of your current billing period.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>5.3 Refunds:</strong> We offer a 14-day money-back guarantee for first-time subscribers. No refunds for partial months after the guarantee period.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">6. Acceptable Use</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                You agree not to:
              </p>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li>Use the Service for any illegal purpose</li>
                <li>Attempt to gain unauthorized access to the Service or related systems</li>
                <li>Interfere with or disrupt the Service or servers</li>
                <li>Upload malicious code, viruses, or harmful content</li>
                <li>Scrape, crawl, or use automated tools without permission</li>
                <li>Share your account with others or resell the Service</li>
                <li>Use the Service to harass, abuse, or harm others</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">7. Data and Privacy</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>7.1 Your Data:</strong> You retain all rights to the data you input into the Service.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>7.2 Data Processing:</strong> We process your data as described in our{' '}
                <Link to="/privacy" className="text-blue-600 hover:text-blue-700">Privacy Policy</Link>.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>7.3 Data Security:</strong> We implement industry-standard security measures to protect your data.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>7.4 Data Backup:</strong> You are responsible for maintaining your own backups. We are not liable for data loss.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">8. Intellectual Property</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>8.1 Our Rights:</strong> The Service, including its code, design, and content, is protected by copyright and other intellectual property laws.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>8.2 License:</strong> We grant you a limited, non-exclusive, non-transferable license to access and use the Service for your business purposes.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>8.3 Feedback:</strong> Any feedback or suggestions you provide may be used by us without compensation or attribution.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">9. Service Availability</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>9.1 Uptime:</strong> We strive for 99.9% uptime but do not guarantee uninterrupted service.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>9.2 Maintenance:</strong> We may perform scheduled maintenance with advance notice when possible.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>9.3 Changes:</strong> We reserve the right to modify, suspend, or discontinue any part of the Service at any time.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">10. Third-Party Services</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                The Service may integrate with third-party services (e.g., Whatnot, Stripe). Your use of these services is subject to their own terms and conditions. We are not responsible for third-party services.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">11. Disclaimers</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, EXPRESS OR IMPLIED.
                WE DISCLAIM ALL WARRANTIES, INCLUDING MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">12. Limitation of Liability</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                TO THE MAXIMUM EXTENT PERMITTED BY LAW, WE SHALL NOT BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL,
                CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR ANY LOSS OF PROFITS, REVENUE, DATA, OR USE, ARISING FROM YOUR USE OF THE SERVICE.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                OUR TOTAL LIABILITY SHALL NOT EXCEED THE AMOUNT YOU PAID US IN THE 12 MONTHS PRECEDING THE CLAIM.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">13. Indemnification</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                You agree to indemnify and hold us harmless from any claims, damages, losses, and expenses arising from
                your use of the Service, violation of these Terms, or infringement of any rights of others.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">14. Termination</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>14.1 By You:</strong> You may terminate your account at any time by cancelling your subscription.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>14.2 By Us:</strong> We may suspend or terminate your account immediately if you violate these Terms,
                engage in fraudulent activity, or for any reason with 30 days notice.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>14.3 Effect:</strong> Upon termination, your right to use the Service ceases immediately.
                We may delete your data after 30 days.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">15. Dispute Resolution</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>15.1 Informal Resolution:</strong> Please contact us first to resolve any disputes informally.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>15.2 Arbitration:</strong> Any disputes that cannot be resolved informally shall be resolved through
                binding arbitration in accordance with the rules of the American Arbitration Association.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>15.3 Class Action Waiver:</strong> You agree not to participate in class action lawsuits against us.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">16. Governing Law</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                These Terms are governed by the laws of the State of Delaware, United States, without regard to conflict of law provisions.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">17. Changes to Terms</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                We may update these Terms from time to time. We will notify you of material changes via email or through the Service.
                Your continued use after changes constitutes acceptance of the new Terms.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">18. Severability</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                If any provision of these Terms is found to be invalid or unenforceable, the remaining provisions shall remain in full force and effect.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">19. Entire Agreement</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                These Terms, together with our Privacy Policy, constitute the entire agreement between you and us regarding the Service.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">20. Contact Information</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                For questions about these Terms, please contact us at:
              </p>
              <div className="bg-gray-50 rounded-lg p-4 mt-4">
                <p className="text-gray-700">
                  <strong>Email:</strong> hello@scan2tray.com<br />
                  <strong>Address:</strong> Scan2Tray, Inc., 123 Commerce Street, Suite 100, Dover, DE 19901
                </p>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
