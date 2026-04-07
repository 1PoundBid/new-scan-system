import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Package, Zap, TrendingUp, Building2, BoxIcon, Scan, LogIn, LogOut, Printer, Download, Upload, Sparkles, Layers, CheckCircle, Clock, ShieldCheck, Target, Menu, X } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';
import { PricingPlans } from '../components/PricingPlans';
import CustomerChatbot from '../components/CustomerChatbot';

export default function LandingPage() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [showPlans, setShowPlans] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    navigate('/', { replace: true });
  };

  const scrollToPricing = () => {
    const pricingSection = document.getElementById('pricing');
    if (pricingSection) {
      pricingSection.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const features = [
    {
      icon: <Scan className="w-8 h-8" />,
      title: 'Smart Scan 2 Tray',
      description: 'Scan items quickly with our intelligent barcode recognition system that works on any device.'
    },
    {
      icon: <BoxIcon className="w-8 h-8" />,
      title: 'Smart Scan 2 Box',
      description: 'Scan and organize items directly into boxes with smart barcode recognition.'
    },
    {
      icon: <Package className="w-8 h-8" />,
      title: 'Item Management',
      description: 'Manage your inventory with powerful tracking and organization tools.'
    },
    {
      icon: <Building2 className="w-8 h-8" />,
      title: 'Box Management',
      description: 'Organize your inventory into boxes with real-time tracking and location management.'
    },
    {
      icon: <TrendingUp className="w-8 h-8" />,
      title: 'Order Fulfillment',
      description: 'Streamline your order processing with automated tracking and shipping integrations.'
    },
    {
      icon: <Zap className="w-8 h-8" />,
      title: 'Real-Time Sync',
      description: 'All your data syncs instantly across all devices for seamless collaboration.'
    }
  ];

  const proPlan = {
    name: 'Pro',
    price: '£39.99',
    period: '/month',
    description: 'Complete scanning solution with everything included',
    features: [
      'Scan2Tray - Scan items into tray locations',
      'Scan2Box - Pack items into shipping boxes',
      'Item Management - Track all inventory',
      'Box Management - Organize shipping boxes',
      'Reports & Analytics - Comprehensive insights',
      'Warehouse Management - Multi-location support',
      'Upload CSV/PDF - Bulk import orders',
      'Broadcast Manager - Customer messaging',
      'Whatnot Postage - Generate shipping labels',
      'Barcode Generator - Create custom barcodes',
      'Whatnot Product Lister - Automate listings',
      'Unlimited orders and team members',
      'Unlimited data retention',
      'Priority email support'
    ],
    cta: 'Start 14-Day Free Trial',
    trial: '14 days',
    slug: 'pro'
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16">
            <div className="flex items-center gap-2 sm:gap-3">
              <img
                src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png"
                alt="Scan2Tray"
                className="h-12 sm:h-16 w-auto"
              />
              <span className="text-lg sm:text-2xl font-bold text-gray-900">Scan2Tray</span>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-8">
              <a href="#features" className="text-gray-600 hover:text-gray-900 transition-colors">Features</a>
              <a href="#pricing" className="text-gray-600 hover:text-gray-900 transition-colors">Pricing</a>
              <a href="#about" className="text-gray-600 hover:text-gray-900 transition-colors">About</a>
            </nav>

            {/* Desktop Actions */}
            <div className="hidden md:flex items-center gap-4">
              {!loading && user ? (
                <>
                  <button
                    onClick={() => navigate('/dashboard')}
                    className="text-gray-600 hover:text-gray-900 font-medium transition-colors"
                  >
                    Dashboard
                  </button>
                  <button
                    onClick={handleLogout}
                    className="flex items-center gap-2 bg-gray-100 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    Logout
                  </button>
                </>
              ) : loading ? (
                <div className="flex items-center gap-2">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                </div>
              ) : (
                <>
                  <button
                    onClick={() => navigate('/login')}
                    className="flex items-center gap-2 text-gray-600 hover:text-gray-900 font-medium transition-colors"
                  >
                    <LogIn className="w-4 h-4" />
                    Login
                  </button>
                  <button
                    onClick={() => navigate('/signup')}
                    className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium"
                  >
                    Sign Up
                  </button>
                </>
              )}
            </div>

            {/* Mobile Menu Button */}
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="md:hidden p-2 text-gray-600 hover:text-gray-900 transition-colors"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

          {/* Mobile Menu */}
          {mobileMenuOpen && (
            <div className="md:hidden py-4 border-t border-gray-200 bg-white">
              <nav className="flex flex-col space-y-4">
                <a
                  href="#features"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-gray-600 hover:text-gray-900 transition-colors py-2 px-4 hover:bg-gray-50 rounded-lg"
                >
                  Features
                </a>
                <a
                  href="#pricing"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-gray-600 hover:text-gray-900 transition-colors py-2 px-4 hover:bg-gray-50 rounded-lg"
                >
                  Pricing
                </a>
                <a
                  href="#about"
                  onClick={() => setMobileMenuOpen(false)}
                  className="text-gray-600 hover:text-gray-900 transition-colors py-2 px-4 hover:bg-gray-50 rounded-lg"
                >
                  About
                </a>
                <div className="border-t border-gray-200 pt-4">
                  {!loading && user ? (
                    <>
                      <button
                        onClick={() => {
                          navigate('/dashboard');
                          setMobileMenuOpen(false);
                        }}
                        className="w-full text-left text-gray-600 hover:text-gray-900 font-medium transition-colors py-2 px-4 hover:bg-gray-50 rounded-lg"
                      >
                        Dashboard
                      </button>
                      <button
                        onClick={() => {
                          handleLogout();
                          setMobileMenuOpen(false);
                        }}
                        className="w-full flex items-center gap-2 bg-gray-100 text-gray-700 px-4 py-3 rounded-lg hover:bg-gray-200 transition-colors mt-2"
                      >
                        <LogOut className="w-4 h-4" />
                        Logout
                      </button>
                    </>
                  ) : loading ? (
                    <div className="flex items-center justify-center py-3">
                      <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-600"></div>
                    </div>
                  ) : (
                    <>
                      <button
                        onClick={() => {
                          navigate('/login');
                          setMobileMenuOpen(false);
                        }}
                        className="w-full flex items-center justify-center gap-2 text-gray-600 hover:text-gray-900 font-medium transition-colors py-3 px-4 border border-gray-300 rounded-lg hover:bg-gray-50"
                      >
                        <LogIn className="w-4 h-4" />
                        Login
                      </button>
                      <button
                        onClick={() => {
                          navigate('/signup');
                          setMobileMenuOpen(false);
                        }}
                        className="w-full bg-blue-600 text-white px-4 py-3 rounded-lg hover:bg-blue-700 transition-colors font-medium mt-2"
                      >
                        Sign Up
                      </button>
                    </>
                  )}
                </div>
              </nav>
            </div>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <section className="bg-gradient-primary py-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-4xl mx-auto">
            <h1 className="text-display text-gray-900 mb-6 leading-tight">
              Streamline Your Order Management on Whatnot
            </h1>
            <p className="text-xl text-gray-600 mb-8 leading-relaxed">
              The All-In-One Whatnot Order Management. No More Wrong Orders Sent, No More Mistakes, No More Bad Reviews. This Order Fulfillment System Saves You Hours Of Time & Mistakes.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                onClick={() => navigate('/signup')}
                className="btn-primary text-lg px-8 py-4 shadow-lg hover:shadow-xl"
              >
                Start 14-Day Free Trial
              </button>
              <button
                onClick={scrollToPricing}
                className="btn-secondary text-lg px-8 py-4 border-2 border-gray-200"
              >
                View Pricing
              </button>
            </div>
            <div className="mt-6 text-center">
              <p className="text-sm text-gray-500">14-day free trial • Card required • Then £39.99/month • Cancel anytime</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-20 bg-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-gray-900 mb-4">Everything You Need</h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto">
              Powerful features designed to make your warehouse operations more efficient
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8 items-stretch">
            {features.map((feature, index) => (
              <div
                key={index}
                className="bg-gradient-to-br from-gray-50 to-white p-8 rounded-xl border border-gray-200 hover:border-blue-300 transition-all hover:shadow-lg group flex flex-col min-h-[280px]"
              >
                <div className="w-16 h-16 bg-blue-100 rounded-lg flex items-center justify-center text-blue-600 mb-4 group-hover:bg-blue-600 group-hover:text-white transition-colors">
                  {feature.icon}
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-3">{feature.title}</h3>
                <p className="text-gray-600 leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Pricing Section */}
      <section id="pricing" className="py-20 bg-gradient-primary">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-heading-1 text-gray-900 mb-4">Simple, Transparent Pricing</h2>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto mb-3">
              One plan with everything included. No hidden fees, no surprises.
            </p>
            <p className="text-2xl font-bold text-blue-600">
              Start with 14 days free, cancel anytime
            </p>
          </div>

          {showPlans ? (
            <PricingPlans
              onSelectPlan={(plan) => {
                if (user) {
                  navigate('/subscription');
                } else {
                  navigate('/signup');
                }
              }}
            />
          ) : (
            <div className="max-w-5xl mx-auto">
              <div className="bg-white rounded-3xl border-[6px] border-blue-500 shadow-2xl overflow-hidden relative">
                <div className="p-8 sm:p-12">
                  <div className="flex flex-col lg:flex-row items-center justify-between gap-8 mb-10">
                    <div className="text-center lg:text-left">
                      <div className="flex items-center justify-center lg:justify-start gap-3 mb-3">
                        <div className="w-14 h-14 bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl flex items-center justify-center">
                          <Zap className="w-7 h-7 text-white" />
                        </div>
                        <h3 className="text-4xl font-bold text-gray-900">{proPlan.name} Plan</h3>
                      </div>
                      <p className="text-gray-600 text-xl">{proPlan.description}</p>
                    </div>

                    <div className="text-center bg-gradient-to-br from-blue-50 to-blue-100 px-10 py-8 rounded-2xl">
                      <div className="flex items-baseline justify-center gap-2 mb-3">
                        <span className="text-6xl font-bold text-gray-900">{proPlan.price}</span>
                        <span className="text-gray-600 text-2xl">{proPlan.period}</span>
                      </div>
                      <div className="inline-flex items-center gap-2 bg-blue-500 text-white px-5 py-2 rounded-full shadow-md">
                        <Sparkles className="w-5 h-5" />
                        <span className="font-bold text-lg">{proPlan.trial} Free Trial</span>
                      </div>
                    </div>
                  </div>

                  <div className="mb-10">
                    <h4 className="text-2xl font-bold text-gray-900 mb-6 flex items-center gap-3">
                      <CheckCircle className="w-7 h-7 text-blue-500" />
                      Everything Included
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {proPlan.features.map((feature, index) => (
                        <div key={index} className="flex items-start gap-3 bg-gray-50 rounded-xl p-4">
                          <div className="flex-shrink-0 w-6 h-6 bg-blue-500 rounded-full flex items-center justify-center mt-1">
                            <Check className="w-4 h-4 text-white" />
                          </div>
                          <span className="text-gray-800 font-medium">{feature}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-blue-50 to-slate-50 rounded-2xl p-6 mb-8">
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-center">
                      <div>
                        <div className="text-4xl font-bold text-blue-600 mb-1">14 Days</div>
                        <div className="text-gray-600">Free trial period</div>
                      </div>
                      <div>
                        <div className="text-4xl font-bold text-blue-600 mb-1">14+</div>
                        <div className="text-gray-600">Premium features</div>
                      </div>
                      <div>
                        <div className="text-4xl font-bold text-blue-600 mb-1">∞</div>
                        <div className="text-gray-600">Unlimited usage</div>
                      </div>
                    </div>
                  </div>

                  <button
                    onClick={() => navigate('/signup')}
                    className="w-full py-6 px-8 rounded-xl font-bold text-2xl bg-gradient-to-r from-blue-500 to-blue-600 text-white hover:from-blue-600 hover:to-blue-700 transition-all shadow-lg hover:shadow-xl transform hover:scale-[1.02] flex items-center justify-center gap-3"
                  >
                    {proPlan.cta}
                    <Sparkles className="w-6 h-6" />
                  </button>

                  <p className="text-center text-gray-500 mt-4 text-sm">
                    Credit card required • First month free • Then £39.99/month • Cancel anytime
                  </p>
                </div>
              </div>

              <div className="mt-12 text-center">
                <p className="text-gray-600 text-lg">
                  Questions? <a href="mailto:hello@scan2tray.com" className="text-blue-600 hover:underline font-semibold">Contact us</a>
                </p>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="py-20 bg-gradient-primary">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Header */}
          <div className="text-center mb-16">
            <h2 className="text-heading-1 text-gray-900 mb-6">
              How Scan2Tray Eliminates Shipping Mistakes
            </h2>
            <p className="text-xl text-gray-600 max-w-3xl mx-auto leading-relaxed">
              Say goodbye to wrong orders, costly mistakes, and bad reviews. Our AI-powered system ensures 100% accuracy
              from the moment you print labels to the second you ship packages.
            </p>
          </div>

          {/* Workflow Steps */}
          <div className="space-y-12 mb-16">
            {/* Step 1 */}
            <div className="flex flex-col md:flex-row items-center gap-8 bg-white rounded-2xl shadow-lg p-8 hover:shadow-xl transition-shadow min-h-[300px]">
              <div className="flex-shrink-0">
                <div className="w-20 h-20 bg-gradient-to-br from-blue-500 to-blue-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
                  <span className="text-3xl font-bold">1</span>
                </div>
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <Printer className="w-6 h-6 text-blue-600" />
                  <h3 className="text-2xl font-bold text-gray-900">Print Your Whatnot Postage Labels</h3>
                </div>
                <p className="text-gray-600 text-lg leading-relaxed mb-3">
                  Print your postage labels from Whatnot exactly as they come out. Keep them in the exact same order they print -
                  this is crucial for the system to work its magic.
                </p>
                <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded">
                  <p className="text-sm text-blue-900 font-medium">
                    Pro Tip: Don't shuffle or reorder your labels. The sequence matters!
                  </p>
                </div>
              </div>
            </div>

            {/* Step 2 */}
            <div className="flex flex-col md:flex-row-reverse items-center gap-8 bg-white rounded-2xl shadow-lg p-8 hover:shadow-xl transition-shadow min-h-[300px]">
              <div className="flex-shrink-0">
                <div className="w-20 h-20 bg-gradient-to-br from-green-500 to-green-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
                  <span className="text-3xl font-bold">2</span>
                </div>
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <Download className="w-6 h-6 text-green-600" />
                  <h3 className="text-2xl font-bold text-gray-900">Save Your Postage Labels PDF</h3>
                </div>
                <p className="text-gray-600 text-lg leading-relaxed mb-3">
                  Save the postage labels PDF file to your computer. This creates a backup and enables our automated
                  processing system to extract all order information instantly.
                </p>
                <div className="bg-green-50 border-l-4 border-green-500 p-4 rounded">
                  <p className="text-sm text-green-900 font-medium">
                    Both PDF and CSV formats are supported for maximum flexibility!
                  </p>
                </div>
              </div>
            </div>

            {/* Step 3 */}
            <div className="flex flex-col md:flex-row items-center gap-8 bg-white rounded-2xl shadow-lg p-8 hover:shadow-xl transition-shadow min-h-[300px]">
              <div className="flex-shrink-0">
                <div className="w-20 h-20 bg-gradient-to-br from-teal-500 to-teal-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
                  <span className="text-3xl font-bold">3</span>
                </div>
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <Upload className="w-6 h-6 text-teal-600" />
                  <h3 className="text-2xl font-bold text-gray-900">Upload to Scan2Tray.com</h3>
                </div>
                <p className="text-gray-600 text-lg leading-relaxed mb-3">
                  Head to <span className="font-semibold text-teal-600">www.scan2tray.com</span>, sign up or log in,
                  and click "Upload PDF or CSV File". Our system automatically extracts all order information and lets
                  you preview before importing.
                </p>
                <div className="bg-teal-50 border-l-4 border-teal-500 p-4 rounded">
                  <p className="text-sm text-teal-900 font-medium">
                    Setup takes less than 5 minutes. No technical skills required!
                  </p>
                </div>
              </div>
            </div>

            {/* Step 4 */}
            <div className="flex flex-col md:flex-row-reverse items-center gap-8 bg-white rounded-2xl shadow-lg p-8 hover:shadow-xl transition-shadow min-h-[300px]">
              <div className="flex-shrink-0">
                <div className="w-20 h-20 bg-gradient-to-br from-purple-500 to-purple-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
                  <span className="text-3xl font-bold">4</span>
                </div>
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <Sparkles className="w-6 h-6 text-purple-600" />
                  <h3 className="text-2xl font-bold text-gray-900">Let the Magic Happen - AI Order Processing</h3>
                </div>
                <p className="text-gray-600 text-lg leading-relaxed mb-3">
                  Our AI-powered system instantly sorts all your orders, organizing them by customer while maintaining
                  the exact same order as your printed labels. What used to take hours now happens in seconds.
                </p>
                <div className="bg-purple-50 border-l-4 border-purple-500 p-4 rounded">
                  <p className="text-sm text-purple-900 font-medium">
                    The intelligent sorting ensures each item knows exactly which customer it belongs to!
                  </p>
                </div>
              </div>
            </div>

            {/* Step 5 */}
            <div className="flex flex-col md:flex-row items-center gap-8 bg-white rounded-2xl shadow-lg p-8 hover:shadow-xl transition-shadow min-h-[300px]">
              <div className="flex-shrink-0">
                <div className="w-20 h-20 bg-gradient-to-br from-orange-500 to-orange-600 rounded-2xl flex items-center justify-center text-white shadow-lg">
                  <span className="text-3xl font-bold">5</span>
                </div>
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <Layers className="w-6 h-6 text-orange-600" />
                  <h3 className="text-2xl font-bold text-gray-900">Scan Items to Trays - Smart AI Guidance</h3>
                </div>
                <p className="text-gray-600 text-lg leading-relaxed mb-4">
                  Start scanning your sold items' barcodes. The AI worker instantly tells you which tray number to
                  place each item in. Voice prompts and visual feedback guide you every step of the way.
                </p>
                <ul className="space-y-2 mb-3">
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-5 h-5 text-orange-600 flex-shrink-0 mt-1" />
                    <span className="text-gray-700">Each item is automatically sorted to the correct customer</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-5 h-5 text-orange-600 flex-shrink-0 mt-1" />
                    <span className="text-gray-700">Real-time voice and visual feedback confirms each scan</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-5 h-5 text-orange-600 flex-shrink-0 mt-1" />
                    <span className="text-gray-700">System notifies you when all items are sorted</span>
                  </li>
                </ul>
                <div className="bg-orange-50 border-l-4 border-orange-500 p-4 rounded">
                  <p className="text-sm text-orange-900 font-medium">
                    No thinking required - just scan and follow the AI's instructions!
                  </p>
                </div>
              </div>
            </div>

            {/* Step 6 */}
            <div className="flex flex-col md:flex-row-reverse items-center gap-8 bg-white rounded-2xl shadow-lg p-8 hover:shadow-xl transition-shadow border-2 border-blue-500 min-h-[300px]">
              <div className="flex-shrink-0">
                <div className="w-20 h-20 bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl flex items-center justify-center text-white shadow-lg">
                  <span className="text-3xl font-bold">6</span>
                </div>
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-3 mb-3">
                  <ShieldCheck className="w-6 h-6 text-blue-600" />
                  <h3 className="text-2xl font-bold text-gray-900">Scan to Box - 100% Accuracy Guaranteed</h3>
                </div>
                <p className="text-gray-600 text-lg leading-relaxed mb-4">
                  Switch to "Scan to Box" mode and start with tray one. Scan each item into the shipping box while the
                  smart AI prompts verify correctness in real-time. The system performs a 100% accuracy check as you go.
                </p>
                <ul className="space-y-2 mb-3">
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-1" />
                    <span className="text-gray-700">AI verifies every item belongs to the current order</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-1" />
                    <span className="text-gray-700">Instant alerts if you pick up the wrong item</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-1" />
                    <span className="text-gray-700">Order completion notification with label instructions</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-1" />
                    <span className="text-gray-700">Scan postage label barcode for final verification</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle className="w-5 h-5 text-blue-600 flex-shrink-0 mt-1" />
                    <span className="text-gray-700">System confirms the correct label matches the correct box</span>
                  </li>
                </ul>
                <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded">
                  <p className="text-sm text-blue-900 font-medium">
                    The AI tells you exactly which label to stick on each package - zero guesswork!
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Key Benefits */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-16 items-stretch">
            <div className="bg-white rounded-xl p-6 shadow-lg hover:shadow-xl transition-shadow text-center flex flex-col min-h-[240px]">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Target className="w-8 h-8 text-green-600" />
              </div>
              <h4 className="text-xl font-bold text-gray-900 mb-2">Zero Wrong Orders</h4>
              <p className="text-gray-600">
                AI verification prevents incorrect items from being packed into any order
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg hover:shadow-xl transition-shadow text-center flex flex-col min-h-[240px]">
              <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <ShieldCheck className="w-8 h-8 text-red-600" />
              </div>
              <h4 className="text-xl font-bold text-gray-900 mb-2">No More Mistakes</h4>
              <p className="text-gray-600">
                Real-time verification at every step ensures perfection from start to finish
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg hover:shadow-xl transition-shadow text-center flex flex-col min-h-[240px]">
              <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-8 h-8 text-yellow-600" />
              </div>
              <h4 className="text-xl font-bold text-gray-900 mb-2">Prevent Bad Reviews</h4>
              <p className="text-gray-600">
                Happy customers receive exactly what they ordered, every single time
              </p>
            </div>

            <div className="bg-white rounded-xl p-6 shadow-lg hover:shadow-xl transition-shadow text-center flex flex-col min-h-[240px]">
              <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <Clock className="w-8 h-8 text-blue-600" />
              </div>
              <h4 className="text-xl font-bold text-gray-900 mb-2">Save Hours Daily</h4>
              <p className="text-gray-600">
                Automated sorting replaces hours of manual organization and double-checking
              </p>
            </div>
          </div>

          {/* Success Metrics */}
          <div className="bg-gradient-to-br from-blue-600 to-blue-700 rounded-2xl p-8 md:p-12 text-white text-center mb-16 shadow-2xl">
            <h3 className="text-3xl md:text-4xl font-bold mb-6">Real Results from Whatnot Sellers</h3>
            <div className="grid md:grid-cols-3 gap-8">
              <div>
                <div className="text-5xl font-bold mb-2">3-5 hrs</div>
                <div className="text-blue-100 text-lg">Saved per day on average</div>
              </div>
              <div>
                <div className="text-5xl font-bold mb-2">100%</div>
                <div className="text-blue-100 text-lg">Shipping accuracy rate</div>
              </div>
              <div>
                <div className="text-5xl font-bold mb-2">100%</div>
                <div className="text-blue-100 text-lg">Order verification guarantee</div>
              </div>
            </div>
          </div>

          {/* CTA */}
          <div className="text-center">
            <h3 className="text-3xl font-bold text-gray-900 mb-4">
              Ready to Eliminate Shipping Mistakes Forever?
            </h3>
            <p className="text-xl text-gray-600 mb-8 max-w-2xl mx-auto">
              Join hundreds of Whatnot sellers who have transformed their order fulfillment process
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                onClick={() => navigate('/signup')}
                className="bg-blue-600 text-white px-10 py-4 rounded-lg hover:bg-blue-700 transition-colors text-lg font-semibold shadow-lg hover:shadow-xl"
              >
                Start 14-Day Free Trial
              </button>
              <button
                onClick={scrollToPricing}
                className="bg-white text-gray-700 px-10 py-4 rounded-lg hover:bg-gray-50 transition-colors text-lg font-semibold border-2 border-gray-200 shadow-lg"
              >
                View Pricing
              </button>
            </div>
            <div className="mt-4 text-center">
              <p className="text-sm text-gray-500">14-day free trial • Card required • Then £39.99/month • Cancel anytime</p>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-gray-900 text-white py-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid md:grid-cols-4 gap-8 mb-8">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <img
                  src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png"
                  alt="Scan2Tray"
                  className="h-12 w-auto"
                />
                <span className="text-xl font-bold">Scan2Tray</span>
              </div>
              <p className="text-gray-400 text-sm">
                The modern way to manage your warehouse operations.
              </p>
            </div>

            <div>
              <h4 className="font-semibold mb-4">Product</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><a href="#features" className="hover:text-white transition-colors">Features</a></li>
                <li><a href="#pricing" className="hover:text-white transition-colors">Pricing</a></li>
                <li><a href="#" className="hover:text-white transition-colors">Integrations</a></li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold mb-4">Company</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><a href="#about" className="hover:text-white transition-colors">About</a></li>
                <li><button onClick={() => navigate('/blog')} className="hover:text-white transition-colors">Blog</button></li>
                <li><a href="#" className="hover:text-white transition-colors">Careers</a></li>
              </ul>
            </div>

            <div>
              <h4 className="font-semibold mb-4">Support</h4>
              <ul className="space-y-2 text-sm text-gray-400">
                <li><a href="#" className="hover:text-white transition-colors">Help Center</a></li>
                <li><a href="mailto:hello@scan2tray.com" className="hover:text-white transition-colors">Contact</a></li>
                <li><a href="/privacy" className="hover:text-white transition-colors">Privacy Policy</a></li>
                <li><a href="/terms" className="hover:text-white transition-colors">Terms of Service</a></li>
                <li><a href="/refund-policy" className="hover:text-white transition-colors">Refund Policy</a></li>
              </ul>
            </div>
          </div>

          <div className="border-t border-gray-800 pt-8 text-center text-sm text-gray-400">
            <p>&copy; 2025 Scan2Tray. All rights reserved.</p>
            <div className="mt-2 flex justify-center gap-4">
              <a href="/privacy" className="hover:text-white transition-colors">Privacy</a>
              <span>·</span>
              <a href="/terms" className="hover:text-white transition-colors">Terms</a>
              <span>·</span>
              <a href="/refund-policy" className="hover:text-white transition-colors">Refunds</a>
            </div>
          </div>
        </div>
      </footer>

      <CustomerChatbot variant="landing" />
    </div>
  );
}
