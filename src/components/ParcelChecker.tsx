import { useState } from 'react';
import { Package, CheckCircle, XCircle, Ruler } from 'lucide-react';
import { calcGirth, calcLengthPlusGirth, validateDims, validateWeight, getWeightTier, cmToInches, inchesToCm, kgToLbs, lbsToKg } from '../lib/shipping';
import { PRESETS, MAX_LENGTH_CM, MAX_LENGTH_PLUS_GIRTH_CM, MAX_WEIGHT_KG } from '../config/shippingRules';

type Unit = 'metric' | 'imperial';

export default function ParcelChecker() {
  const [length, setLength] = useState<string>('');
  const [width, setWidth] = useState<string>('');
  const [height, setHeight] = useState<string>('');
  const [weight, setWeight] = useState<string>('');
  const [unit, setUnit] = useState<Unit>('metric');

  const lengthNum = parseFloat(length) || 0;
  const widthNum = parseFloat(width) || 0;
  const heightNum = parseFloat(height) || 0;
  const weightNum = parseFloat(weight) || 0;

  const lengthCm = unit === 'metric' ? lengthNum : inchesToCm(lengthNum);
  const widthCm = unit === 'metric' ? widthNum : inchesToCm(widthNum);
  const heightCm = unit === 'metric' ? heightNum : inchesToCm(heightNum);
  const weightKg = unit === 'metric' ? weightNum : lbsToKg(weightNum);

  const girth = calcGirth(widthCm, heightCm);
  const lengthPlusGirth = calcLengthPlusGirth(lengthCm, widthCm, heightCm);
  const dimValidation = validateDims(lengthCm, widthCm, heightCm);
  const weightValidation = validateWeight(weightKg);
  const tier = getWeightTier(weightKg);

  const isValid = dimValidation.isValid && weightValidation.valid && weightKg <= MAX_WEIGHT_KG;

  const handlePreset = (preset: typeof PRESETS[0]) => {
    if (unit === 'metric') {
      setLength(preset.length.toString());
      setWidth(preset.width.toString());
      setHeight(preset.height.toString());
      setWeight(preset.weight.toString());
    } else {
      setLength(cmToInches(preset.length).toFixed(2));
      setWidth(cmToInches(preset.width).toFixed(2));
      setHeight(cmToInches(preset.height).toFixed(2));
      setWeight(kgToLbs(preset.weight).toFixed(2));
    }
  };

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <div className="flex items-center gap-3 mb-6">
        <Package className="w-6 h-6 text-blue-600" />
        <h2 className="text-2xl font-bold text-gray-900">Single Parcel Checker</h2>
      </div>

      <div className="mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-4">
          <span className="text-sm font-medium text-gray-700">Units:</span>
          <div className="flex gap-2">
            <button
              onClick={() => setUnit('metric')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                unit === 'metric'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Metric (cm/kg)
            </button>
            <button
              onClick={() => setUnit('imperial')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                unit === 'imperial'
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
              }`}
            >
              Imperial (in/lb)
            </button>
          </div>
        </div>

        <div className="mb-4">
          <span className="text-sm font-medium text-gray-700 block mb-2">Quick Presets:</span>
          <div className="flex flex-wrap gap-2">
            {PRESETS.map((preset) => (
              <button
                key={preset.name}
                onClick={() => handlePreset(preset)}
                className="px-3 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 text-sm rounded-lg transition-colors"
              >
                {preset.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 mb-6">
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Length ({unit === 'metric' ? 'cm' : 'in'})
          </label>
          <input
            type="number"
            value={length}
            onChange={(e) => setLength(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="0"
            step="0.1"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Width ({unit === 'metric' ? 'cm' : 'in'})
          </label>
          <input
            type="number"
            value={width}
            onChange={(e) => setWidth(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="0"
            step="0.1"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Height ({unit === 'metric' ? 'cm' : 'in'})
          </label>
          <input
            type="number"
            value={height}
            onChange={(e) => setHeight(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="0"
            step="0.1"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 mb-2">
            Weight ({unit === 'metric' ? 'kg' : 'lb'})
          </label>
          <input
            type="number"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            placeholder="0"
            step="0.1"
          />
        </div>
      </div>

      {lengthNum > 0 && widthNum > 0 && heightNum > 0 && weightNum > 0 && (
        <>
          <div className="bg-gray-50 rounded-lg p-4 mb-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
              <Ruler className="w-4 h-4" />
              Calculations
            </h3>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Girth (2×W + 2×H):</span>
                <span className="font-medium">{girth.toFixed(1)} cm</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Length + Girth:</span>
                <span className="font-medium">{lengthPlusGirth.toFixed(1)} cm</span>
              </div>
            </div>
          </div>

          <div className="space-y-3 mb-6">
            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="text-sm font-medium text-gray-700">Length ≤ {MAX_LENGTH_CM} cm</span>
              {dimValidation.lengthValid ? (
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <span className="text-sm font-semibold text-green-600">Pass</span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <XCircle className="w-5 h-5 text-red-600" />
                  <span className="text-sm font-semibold text-red-600">Fail</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="text-sm font-medium text-gray-700">L + Girth ≤ {MAX_LENGTH_PLUS_GIRTH_CM} cm</span>
              {dimValidation.lengthPlusGirthValid ? (
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <span className="text-sm font-semibold text-green-600">Pass</span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <XCircle className="w-5 h-5 text-red-600" />
                  <span className="text-sm font-semibold text-red-600">Fail</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
              <span className="text-sm font-medium text-gray-700">Weight ≤ {MAX_WEIGHT_KG} kg</span>
              {weightValidation.valid ? (
                <div className="flex items-center gap-2">
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <span className="text-sm font-semibold text-green-600">Pass</span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <XCircle className="w-5 h-5 text-red-600" />
                  <span className="text-sm font-semibold text-red-600">Fail</span>
                </div>
              )}
            </div>
          </div>

          {tier && (
            <div className="mb-6">
              <div className="bg-gradient-to-r from-blue-50 to-blue-100 border-2 border-blue-300 rounded-lg p-4">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-sm font-semibold text-gray-700">Weight Tier</span>
                  <span className="text-3xl font-bold text-blue-600">{tier.id}</span>
                </div>
                <p className="text-sm text-gray-600">{tier.description}</p>
              </div>
            </div>
          )}

          <div className={`p-4 rounded-lg ${isValid ? 'bg-green-50 border-2 border-green-300' : 'bg-red-50 border-2 border-red-300'}`}>
            <div className="flex items-center gap-2 mb-2">
              {isValid ? (
                <>
                  <CheckCircle className="w-5 h-5 text-green-600" />
                  <span className="font-semibold text-green-900">Within Whatnot Limits</span>
                </>
              ) : (
                <>
                  <XCircle className="w-5 h-5 text-red-600" />
                  <span className="font-semibold text-red-900">Not Acceptable</span>
                </>
              )}
            </div>
            {dimValidation.notes.length > 0 && (
              <ul className="text-sm space-y-1 ml-7">
                {dimValidation.notes.map((note, idx) => (
                  <li key={idx} className={isValid ? 'text-gray-700' : 'text-red-700'}>{note}</li>
                ))}
              </ul>
            )}
            {weightValidation.notes.length > 0 && (
              <ul className="text-sm space-y-1 ml-7">
                {weightValidation.notes.map((note, idx) => (
                  <li key={idx} className="text-red-700">{note}</li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
