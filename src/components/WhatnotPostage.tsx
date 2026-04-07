import { ArrowLeft } from 'lucide-react';
import ParcelChecker from './ParcelChecker';
import BundlingSimulator from './BundlingSimulator';

interface WhatnotPostageProps {
  onBack: () => void;
}

export default function WhatnotPostage({ onBack }: WhatnotPostageProps) {
  return (
    <div className="min-h-screen bg-gray-100 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 sm:gap-4 min-w-0">
            <img src="/cdcaa044-9f49-4351-b1c0-e89676b9545e.png" alt="Scan2Tray Logo" className="h-16 sm:h-24 lg:h-36 w-auto flex-shrink-0" />
            <div className="min-w-0">
              <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-gray-900 truncate">Whatnot Postage Calculator</h1>
              <p className="text-sm sm:text-base text-gray-600">Check UK Whatnot shipping limits and weight tiers</p>
            </div>
          </div>
          <button
            onClick={onBack}
            className="w-full sm:w-auto bg-slate-600 hover:bg-slate-700 text-white px-4 sm:px-6 py-2 sm:py-3 rounded-lg transition-colors whitespace-nowrap flex items-center justify-center gap-2 flex-shrink-0"
          >
            <ArrowLeft className="w-5 h-5" />
            Back to Dashboard
          </button>
        </div>

        <div className="bg-blue-50 border-l-4 border-blue-500 rounded-lg p-4 mb-6">
          <h3 className="font-semibold text-blue-900 mb-2">UK Whatnot Shipping Limits</h3>
          <ul className="text-sm text-blue-800 space-y-1">
            <li>Maximum Length: 120 cm</li>
            <li>Maximum Length + Girth: 245 cm (Girth = 2×Width + 2×Height)</li>
            <li>Maximum Weight: 15 kg</li>
            <li>Pricing is based on weight tier (A/B/C/D); dimensions only gatekeep acceptance</li>
            <li>Parcels exceeding Royal Mail Medium limits route via Parcelforce under RM48 umbrella</li>
          </ul>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <ParcelChecker />
          <BundlingSimulator />
        </div>

        <div className="mt-6 bg-blue-50 border-2 border-blue-200 rounded-lg p-4">
          <h3 className="font-semibold text-gray-900 mb-2">Notes</h3>
          <ul className="text-sm text-gray-700 space-y-1">
            <li>Weight tiers determine shipping costs (A: 0-2kg, B: 2-5kg, C: 5-10kg, D: 10-15kg)</li>
            <li>The bundling simulator uses greedy packing to estimate parcel splits</li>
            <li>Items exceeding 15 kg must be split into multiple parcels</li>
            <li>Dimensions are validated against Whatnot contract limits</li>
            <li>Export parcel breakdowns as CSV for record keeping</li>
          </ul>
        </div>
      </div>
    </div>
  );
}
