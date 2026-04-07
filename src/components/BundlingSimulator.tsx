import { useState } from 'react';
import { Layers, Plus, Trash2, Download } from 'lucide-react';
import { packIntoParcels, ParcelItem } from '../lib/shipping';
import { MAX_WEIGHT_KG } from '../config/shippingRules';

export default function BundlingSimulator() {
  const [items, setItems] = useState<ParcelItem[]>([]);
  const [itemName, setItemName] = useState('');
  const [itemWeight, setItemWeight] = useState('');
  const [maxParcelWeight, setMaxParcelWeight] = useState(MAX_WEIGHT_KG.toString());

  const handleAddItem = () => {
    if (!itemName.trim() || !itemWeight) return;

    const weight = parseFloat(itemWeight);
    if (isNaN(weight) || weight <= 0) return;

    setItems([...items, { name: itemName, weightKg: weight }]);
    setItemName('');
    setItemWeight('');
  };

  const handleRemoveItem = (index: number) => {
    setItems(items.filter((_, i) => i !== index));
  };

  const parcels = items.length > 0 ? packIntoParcels(items, parseFloat(maxParcelWeight)) : [];

  const handleExportCSV = () => {
    if (parcels.length === 0) return;

    const headers = ['Parcel Number', 'Items', 'Total Weight (kg)', 'Weight Tier'];
    const rows = parcels.map(parcel => [
      parcel.parcelNumber.toString(),
      parcel.items.map(item => `${item.name} (${item.weightKg}kg)`).join('; '),
      parcel.totalWeight.toFixed(2),
      parcel.tier
    ]);

    const csv = [
      headers.join(','),
      ...rows.map(row => row.map(cell => `"${cell}"`).join(','))
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `whatnot-parcels-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalWeight = items.reduce((sum, item) => sum + item.weightKg, 0);

  return (
    <div className="bg-white rounded-xl shadow-lg p-6">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <Layers className="w-6 h-6 text-blue-600 flex-shrink-0" />
          <h2 className="text-xl sm:text-2xl font-bold text-gray-900">Multi-Item Bundling Simulator</h2>
        </div>
        {parcels.length > 0 && (
          <button
            onClick={handleExportCSV}
            className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-green-600 to-green-700 hover:from-green-700 hover:to-green-800 text-white rounded-lg transition-colors whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
        )}
      </div>

      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-700 mb-2">
          Max Parcel Weight (kg)
        </label>
        <input
          type="number"
          value={maxParcelWeight}
          onChange={(e) => setMaxParcelWeight(e.target.value)}
          className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
          step="0.1"
        />
        <p className="text-xs text-gray-700 mt-1">Default: {MAX_WEIGHT_KG} kg (Whatnot maximum)</p>
      </div>

      <div className="bg-gray-50 rounded-lg p-4 mb-6">
        <h3 className="text-sm font-semibold text-gray-700 mb-3">Add Items</h3>
        <div className="flex flex-col sm:flex-row gap-2">
          <input
            type="text"
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
            placeholder="Item name"
            className="flex-1 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            onKeyPress={(e) => e.key === 'Enter' && handleAddItem()}
          />
          <div className="flex gap-2">
            <input
              type="number"
              value={itemWeight}
              onChange={(e) => setItemWeight(e.target.value)}
              placeholder="Weight (kg)"
              className="flex-1 sm:w-32 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              step="0.1"
              onKeyPress={(e) => e.key === 'Enter' && handleAddItem()}
            />
            <button
              onClick={handleAddItem}
              className="flex items-center justify-center gap-2 px-4 py-2 bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white rounded-lg transition-colors whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span className="hidden sm:inline">Add</span>
            </button>
          </div>
        </div>
      </div>

      {items.length > 0 && (
        <div className="mb-6">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-semibold text-gray-700">Items ({items.length})</h3>
            <span className="text-sm text-gray-600">Total: {totalWeight.toFixed(2)} kg</span>
          </div>
          <div className="space-y-2 max-h-48 overflow-y-auto">
            {items.map((item, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                <div>
                  <span className="font-medium text-gray-900">{item.name}</span>
                  <span className="text-sm text-gray-600 ml-2">{item.weightKg} kg</span>
                </div>
                <button
                  onClick={() => handleRemoveItem(index)}
                  className="text-red-600 hover:text-red-700 transition-colors"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {parcels.length > 0 && (
        <div>
          <div className="bg-gradient-to-r from-green-50 to-green-100 border-2 border-green-300 rounded-lg p-4 mb-4">
            <div className="flex items-center justify-between">
              <span className="text-lg font-semibold text-gray-900">Parcels Required</span>
              <span className="text-3xl font-bold text-green-600">{parcels.length}</span>
            </div>
          </div>

          <div className="space-y-4">
            {parcels.map((parcel) => (
              <div key={parcel.parcelNumber} className="border-2 border-gray-200 rounded-lg p-4">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                      <span className="text-lg font-bold text-blue-600">{parcel.parcelNumber}</span>
                    </div>
                    <div>
                      <div className="font-semibold text-gray-900">Parcel {parcel.parcelNumber}</div>
                      <div className="text-sm text-gray-600">{parcel.items.length} item(s)</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm text-gray-600">Total Weight</div>
                    <div className="text-xl font-bold text-gray-900">{parcel.totalWeight.toFixed(2)} kg</div>
                  </div>
                </div>

                <div className={`inline-block px-3 py-1 rounded-full text-sm font-semibold mb-3 ${
                  parcel.tier === 'OVERWEIGHT'
                    ? 'bg-red-100 text-red-700'
                    : parcel.tier === 'D'
                    ? 'bg-orange-100 text-orange-700'
                    : parcel.tier === 'C'
                    ? 'bg-yellow-100 text-yellow-700'
                    : parcel.tier === 'B'
                    ? 'bg-green-100 text-green-700'
                    : 'bg-blue-100 text-blue-700'
                }`}>
                  {parcel.tier === 'OVERWEIGHT' ? 'OVERWEIGHT - SPLIT REQUIRED' : `Tier ${parcel.tier}`}
                </div>

                <div className="space-y-1">
                  {parcel.items.map((item, idx) => (
                    <div key={idx} className="text-sm text-gray-700 flex justify-between">
                      <span>{item.name}</span>
                      <span className="text-gray-500">{item.weightKg} kg</span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {items.length === 0 && (
        <div className="text-center py-12 text-gray-500">
          <Layers className="w-12 h-12 mx-auto mb-3 text-gray-400" />
          <p>Add items above to simulate smart bundling</p>
        </div>
      )}
    </div>
  );
}
