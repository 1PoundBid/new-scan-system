import { Link } from 'react-router-dom';
import { Home, DollarSign } from 'lucide-react';

export default function RefundPolicy() {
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
            <DollarSign className="w-8 h-8 text-blue-600" />
            <h1 className="text-4xl font-bold text-gray-900">Refund & Cancellation Policy</h1>
          </div>

          <p className="text-sm text-gray-600 mb-8">
            Last Updated: November 4, 2025
          </p>

          <div className="prose prose-gray max-w-none">
            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">1. Money-Back Guarantee</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                We offer a <strong>14-day money-back guarantee</strong> for first-time subscribers. If you're not
                completely satisfied with Scan2Tray within the first 14 days of your initial subscription, we will
                provide a full refund of your subscription fee.
              </p>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mt-4">
                <p className="text-sm text-blue-900">
                  <strong>Note:</strong> The 14-day guarantee applies only to your first subscription payment. Renewal
                  payments are not eligible for refunds under this guarantee.
                </p>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">2. Subscription Cancellation</h2>

              <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">2.1 How to Cancel</h3>
              <p className="text-gray-700 leading-relaxed mb-4">
                You can cancel your subscription at any time through:
              </p>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li>Your account settings in the Scan2Tray dashboard</li>
                <li>The subscription management page</li>
                <li>The Stripe Customer Portal (linked in your account)</li>
                <li>By contacting our support team at hello@scan2tray.com</li>
              </ul>

              <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">2.2 Effect of Cancellation</h3>
              <p className="text-gray-700 leading-relaxed mb-4">
                When you cancel your subscription:
              </p>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li>Your subscription will not renew at the end of the current billing period</li>
                <li>You will retain full access to all features until the end of your paid period</li>
                <li>Your data will be preserved for 30 days after cancellation</li>
                <li>You can reactivate your subscription at any time before data deletion</li>
                <li>No refund will be provided for the unused portion of your current billing period (except during the 14-day guarantee period)</li>
              </ul>

              <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">2.3 Immediate Cancellation</h3>
              <p className="text-gray-700 leading-relaxed mb-4">
                If you wish to cancel immediately and stop using the service before the end of your billing period,
                you can do so, but you will not receive a refund for the remaining time in your subscription period.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">3. Refund Eligibility</h2>

              <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">3.1 Eligible for Refund:</h3>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li>First-time subscriptions within 14 days of purchase</li>
                <li>Duplicate charges or billing errors</li>
                <li>Service unavailability lasting more than 48 consecutive hours (prorated refund)</li>
                <li>Charges made after subscription cancellation</li>
              </ul>

              <h3 className="text-xl font-semibold text-gray-900 mb-3 mt-6">3.2 Not Eligible for Refund:</h3>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li>Renewal payments after the initial 14-day period</li>
                <li>Partial months of service (except during the guarantee period)</li>
                <li>Subscriptions cancelled mid-billing cycle (you retain access until period end)</li>
                <li>Dissatisfaction with features after the 14-day guarantee period</li>
                <li>Change of mind after the initial guarantee period</li>
                <li>Annual subscriptions after 14 days (no prorated refunds)</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">4. Requesting a Refund</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                To request a refund:
              </p>
              <ol className="list-decimal pl-6 text-gray-700 space-y-3 mb-4">
                <li>
                  <strong>Contact Us:</strong> Email hello@scan2tray.com with subject line "Refund Request"
                </li>
                <li>
                  <strong>Provide Information:</strong> Include your account email, subscription details, and reason for refund
                </li>
                <li>
                  <strong>Processing Time:</strong> Refund requests are processed within 5-7 business days
                </li>
                <li>
                  <strong>Payment Return:</strong> Refunds are issued to the original payment method within 7-10 business days
                </li>
              </ol>
              <div className="bg-gray-50 border border-gray-200 rounded-lg p-4 mt-4">
                <p className="text-sm text-gray-700">
                  <strong>Important:</strong> Refund requests must be made within 14 days of the initial subscription
                  payment to be eligible under our money-back guarantee.
                </p>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">5. Billing Disputes</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                If you notice an unexpected charge or billing error:
              </p>
              <ul className="list-disc pl-6 text-gray-700 space-y-2 mb-4">
                <li>Contact us immediately at hello@scan2tray.com</li>
                <li>Provide your account information and details of the disputed charge</li>
                <li>We will investigate and respond within 48 hours</li>
                <li>Legitimate billing errors will be refunded promptly</li>
              </ul>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">6. Downgrading Plans</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>6.1 Plan Downgrades:</strong> You can downgrade your subscription plan at any time. The downgrade
                will take effect at the start of your next billing period.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>6.2 No Prorated Refunds:</strong> Downgrading does not result in a prorated refund for your
                current billing period. You will maintain your current plan level until the next billing date.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>6.3 Feature Access:</strong> After downgrade, features not included in your new plan will be
                restricted, but your data will be preserved.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">7. Upgrading Plans</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>7.1 Immediate Access:</strong> When you upgrade your plan, you gain immediate access to new features.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>7.2 Prorated Charges:</strong> You will be charged the prorated difference between your current
                plan and new plan for the remainder of the billing period.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">8. Annual Subscriptions</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>8.1 Commitment:</strong> Annual subscriptions represent a 12-month commitment at a discounted rate.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>8.2 Cancellation:</strong> You can cancel annual subscriptions at any time, but no refund will be
                provided for unused months (except within the initial 14-day guarantee period).
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>8.3 Renewal:</strong> Annual subscriptions auto-renew unless cancelled before the renewal date.
                We will send a reminder 30 days before renewal.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">9. Failed Payments</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>9.1 Payment Retry:</strong> If a payment fails, we will automatically retry the charge up to 3 times
                over 7 days.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>9.2 Grace Period:</strong> You will have a 7-day grace period to update your payment method.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>9.3 Service Suspension:</strong> If payment cannot be collected after the grace period, your
                subscription will be suspended, and data access will be restricted.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>9.4 Reactivation:</strong> You can reactivate by updating your payment method within 30 days.
                After 30 days, your account and data may be permanently deleted.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">10. Exceptional Circumstances</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                In exceptional circumstances (such as prolonged service outages, significant feature unavailability, or
                other extraordinary situations), we may offer prorated refunds or service credits at our discretion.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                Please contact us at hello@scan2tray.com to discuss your specific situation.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">11. Third-Party Charges</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                We are not responsible for any fees charged by your bank or payment provider (such as currency conversion
                fees, transaction fees, or overdraft charges).
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">12. Account Termination by Us</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>12.1 Violations:</strong> We reserve the right to terminate accounts that violate our Terms of Service.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>12.2 Refund Policy:</strong> Accounts terminated for violations are not eligible for refunds.
              </p>
              <p className="text-gray-700 leading-relaxed mb-4">
                <strong>12.3 Good Standing:</strong> If we terminate your account while it is in good standing, we will
                provide a prorated refund for unused time.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">13. Changes to This Policy</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                We may update this Refund and Cancellation Policy from time to time. Material changes will be communicated
                via email. Your continued use of the Service after changes constitutes acceptance of the updated policy.
              </p>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">14. Contact Information</h2>
              <p className="text-gray-700 leading-relaxed mb-4">
                For questions about refunds or cancellations:
              </p>
              <div className="bg-gray-50 rounded-lg p-4 mt-4">
                <p className="text-gray-700">
                  <strong>Refund Requests:</strong> hello@scan2tray.com<br />
                  <strong>Billing Questions:</strong> hello@scan2tray.com<br />
                  <strong>General Support:</strong> hello@scan2tray.com<br />
                  <strong>Phone:</strong> 1-800-SCAN2TRAY (1-800-722-6287)<br />
                  <strong>Address:</strong> Scan2Tray, Inc., 123 Commerce Street, Suite 100, Dover, DE 19901
                </p>
              </div>
            </section>

            <section className="mb-8">
              <h2 className="text-2xl font-semibold text-gray-900 mb-4">15. Summary</h2>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <ul className="list-disc pl-6 text-blue-900 space-y-2">
                  <li><strong>14-day money-back guarantee</strong> for first-time subscribers</li>
                  <li><strong>Cancel anytime</strong> - retain access until period end</li>
                  <li><strong>No prorated refunds</strong> after the guarantee period</li>
                  <li><strong>Data preserved for 30 days</strong> after cancellation</li>
                  <li><strong>Billing errors</strong> will be corrected promptly</li>
                  <li><strong>Contact us</strong> for any questions or concerns</li>
                </ul>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  );
}
