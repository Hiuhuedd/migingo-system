// components/inventory/sections/ProductNameInput.jsx
import { useState, useEffect, useRef } from "react";
import { Package } from "lucide-react";
import { parseSupplierItem } from "@/lib/universalSupplierParser";

export default function ProductNameInput({ value, onChange, onSelect, onPackagingDetected }) {
  const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";
  const [suggestions, setSuggestions] = useState([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const inputRef = useRef(null);

  // Load supplier catalog
  useEffect(() => {
    fetch(`${API_BASE_URL}/api/suppliers`)
      .then(r => r.json())
      .then(data => setSuggestions(data))
      .catch(() => {});
  }, []);

  // Filter suggestions
  const filtered = value.length > 1
    ? suggestions
        .filter(item => item.name.toLowerCase().includes(value.toLowerCase()))
        .slice(0, 8)
    : [];

  // Auto-detect packaging from name
  useEffect(() => {
    const parsed = parseSupplierItem(value);
    if (parsed?.packagingStructure?.layers >= 2) {
      const layers = [];
      const s = parsed.packagingStructure;

      if (s.layers === 3) {
        layers.push({ qty: s.outer.quantity, unit: s.outer.unit });
        layers.push({ qty: s.middle.quantity, unit: s.middle.unit });
        layers.push({ qty: s.inner.quantity, unit: s.inner.unit });
      } else if (s.layers === 2) {
        layers.push({ qty: s.outer.quantity, unit: s.outer.unit });
        layers.push({ qty: s.inner.quantity, unit: s.inner.unit });
      }

      onPackagingDetected(layers);
    }
  }, [value, onPackagingDetected]);

  const handleSelect = (item) => {
    onSelect(item);
    setShowSuggestions(false);
    inputRef.current?.focus();
  };

  return (
    <div className="glass-panel p-6 relative">
      <label className="mb-3 flex items-center gap-2 text-sm font-semibold text-slate-800">
        <Package size={18} className="text-sky-600" />
        Product Name (type to search supplier catalog)
      </label>

      <input
        ref={inputRef}
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        onFocus={() => setShowSuggestions(true)}
        onBlur={() => setTimeout(() => setShowSuggestions(false), 200)}
        className="input-field text-sm py-3"
        placeholder="e.g. SPEED TUTTI FRUTTI 20 BOXES × 100 PCS"
      />

      {showSuggestions && filtered.length > 0 && (
        <div className="absolute z-50 mt-2 max-h-64 w-full overflow-y-auto glass-panel shadow-lg">
          {filtered.map((item, i) => (
            <button
              key={i}
              type="button"
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => handleSelect(item)}
              className="w-full border-b px-4 py-3 text-left text-sm text-slate-800 last:border-b-0 hover:bg-slate-50"
            >
              <div className="font-bold text-gray-800">{item.name}</div>
              <div className="text-sm text-gray-600">KSh {item.price} • {item.category}</div>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}