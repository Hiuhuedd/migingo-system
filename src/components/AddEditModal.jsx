// components/inventory/AddEditItem.jsx
"use client";

import { useRouter} from "next/navigation";
import ProductNameInput from "./sections/ProductNameInput";
import PackagingBuilder from "./sections/PackagingBuilder";
import CategorySelect from "./sections/CategorySelect";
import PricingAndStockSection from "./sections/PricingAndStockSection";
import { useState } from "react";
import { isMeasurementUnit } from "@/lib/unitUtils";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

export default function AddEditItem({ item }) {
  const router = useRouter();
  const isEdit = !!item;
  const initialPackaging = Array.isArray(item?.packagingStructure)
    ? item.packagingStructure
    : [];

  const [form, setForm] = useState({
    productName: item?.productName || "",
    category: item?.category || "misc",
    buyingPricePerUnit: item?.buyingPricePerUnit || "",
    lowStockAlert: item?.lowStockAlert || "5",
  });

  const [packagingLayers, setPackagingLayers] = useState(
    initialPackaging
  );
  const [layerPrices, setLayerPrices] = useState(() => {
    const prices = {};
    initialPackaging.forEach((layer, i) => {
      // Always initialize price for non-measurement layers, even if undefined
      const isMeasurement = isMeasurementUnit(layer.unit);
      if (!isMeasurement) {
        prices[i] = (layer.sellingPrice != null ? layer.sellingPrice : "").toString();
      }
    });
    return prices;
  });
  const [layerStock, setLayerStock] = useState(() => {
    const stock = {};
    initialPackaging.forEach((layer, i) => {
      // Always initialize stock for non-measurement layers, even if 0
      const isMeasurement = isMeasurementUnit(layer.unit);
      if (!isMeasurement) {
        stock[i] = (layer.stock != null ? layer.stock : "0").toString();
      }
    });
    return stock;
  });
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (saving) return; // prevent duplicate submissions
    setSaving(true);
    const totalPieces = packagingLayers.reduce((acc, l, i) => {
      const qty = parseInt(l.qty) || 1;
      if (i === 0) return qty;
      if (isMeasurementUnit(l.unit)) return acc; // don't multiply by measurement-only units
      return acc * qty;
    }, 1);

    // Choose the last non-measurement layer for "per piece" price
    let pricePerPieceIndex = packagingLayers.length - 1;
    while (
      pricePerPieceIndex > 0 &&
      isMeasurementUnit(packagingLayers[pricePerPieceIndex]?.unit)
    ) {
      pricePerPieceIndex -= 1;
    }

    const payload = {
      ...form,
      buyingPricePerUnit: Number(form.buyingPricePerUnit || 0),
      supplierUnit: packagingLayers[0]?.unit || "CTN",
      supplierUnitQuantity: totalPieces,
      packagingStructure: packagingLayers.map((l, i) => {
        const isMeasurement = isMeasurementUnit(l.unit);
        return {
          qty: parseInt(l.qty),
          unit: l.unit,
          // Don't save price/stock for measurement units
          sellingPrice: isMeasurement ? null : (layerPrices[i] ? parseFloat(layerPrices[i]) : null),
          stock: isMeasurement ? null : parseInt(layerStock[i] || 0),
        };
      }),
      sellingPricePerPiece: parseFloat(layerPrices[pricePerPieceIndex]) || 0,
      // Ensure stockInSupplierUnits is a number (the master layer stock)
      stockInSupplierUnits: parseInt(layerStock[0] || 0),
      lowStockAlert: Number(form.lowStockAlert),
    };

    try {
      const method = isEdit ? "PUT" : "POST";
      const url = isEdit
        ? `${API_BASE_URL}/api/inventory/${item.id}`
        : `${API_BASE_URL}/api/inventory`;

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (res.ok) {
        router.push("/dashboard");
        router.refresh(); // Refresh server component list
      } else {
        alert("Save failed");
      }
    } catch (err) {
      alert("Error: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full py-8">
      <div className="mx-auto max-w-5xl space-y-8 glass-panel px-6 py-8">
        <ProductNameInput
          value={form.productName}
          onChange={(v) => setForm({ ...form, productName: v })}
          onSelect={(s) => setForm({
            ...form,
            productName: s.name,
            buyingPricePerUnit: s.price,
            category: s.category || "misc",
          })}
          onPackagingDetected={setPackagingLayers}
        />

        <PackagingBuilder layers={packagingLayers} onUpdate={setPackagingLayers} />

        <CategorySelect value={form.category} onChange={(v) => setForm({ ...form, category: v })} />

        <PricingAndStockSection
          buyingPrice={form.buyingPricePerUnit}
          onBuyingPriceChange={(v) => setForm({ ...form, buyingPricePerUnit: v })}
          layers={packagingLayers}
          layerPrices={layerPrices}
          layerStock={layerStock}
          onLayerPriceChange={setLayerPrices}
          onLayerStockChange={setLayerStock}
        />

        <div className="flex gap-4 pt-6">
          <button
            onClick={handleSave}
            className="btn-primary flex-1 py-4 text-sm"
            disabled={saving}
          >
            {saving ? (
              <span className="flex items-center justify-center gap-2">
                <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z"></path>
                </svg>
                {isEdit ? "Updating..." : "Saving..."}
              </span>
            ) : (
              (isEdit ? "Update Item" : "Add to Inventory")
            )}
          </button>
          <button
            onClick={() => router.push("/dashboard")}
            className="btn-ghost px-6 py-4 text-sm"
            disabled={saving}
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}