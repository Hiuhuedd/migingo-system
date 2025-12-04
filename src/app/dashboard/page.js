"use client"
import { useState, useEffect } from "react";
import { Plus, Search, Edit, Trash2, Package, AlertTriangle, TrendingUp, Filter } from "lucide-react";
import Link from "next/link";
import AddEditModal from "../../components/AddEditModal";

export default function Dashboard() {
  const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

  const [items, setItems] = useState([]);
  const [allItems, setAllItems] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("all");
  const [stockFilter, setStockFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    total: 0,
    lowStock: 0,
    totalValue: 0,
    expectedRevenue: 0,
    categories: {}
  });

  // Real-time via SSE
  useEffect(() => {
    if (!API_BASE_URL) {
      console.error("API Base URL is not defined!");
      setLoading(false);
      return;
    }

    const evtSource = new EventSource(`${API_BASE_URL}/api/inventory/stream`);

    evtSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        setAllItems(data);
        setLoading(false);
      } catch (err) {
        console.error("Parse error:", err);
      }
    };

    evtSource.onerror = (err) => {
      console.error("SSE Error:", err);
      setLoading(false);
    };

    return () => evtSource.close();
  }, [API_BASE_URL]);

  // Filter and calculate stats
  useEffect(() => {
    let filtered = [...allItems];

    // Search filter
    if (search) {
      const term = search.toLowerCase();
      filtered = filtered.filter(item =>
        item.productName?.toLowerCase().includes(term) ||
        item.category?.toLowerCase().includes(term)
      );
    }

    // Category filter
    if (category !== "all") {
      filtered = filtered.filter(item => item.category === category);
    }

    // Stock filter
    if (stockFilter === "low") {
      filtered = filtered.filter(item => item.stockInSupplierUnits <= item.lowStockAlert);
    } else if (stockFilter === "out") {
      filtered = filtered.filter(item => item.stockInSupplierUnits === 0);
    }

    setItems(filtered);

    // Calculate stats
    const lowStock = allItems.filter(item => item.stockInSupplierUnits <= item.lowStockAlert).length;

    // Stock value: total pieces * cost per piece (accounts for packagingStructure loose units)
    let totalValue = 0;

    // compute expected revenue (uses calculateTotalPieces + per-piece selling price)
    let expectedRevenue = 0;

    const categoryCount = {};
    allItems.forEach(item => {
      categoryCount[item.category] = (categoryCount[item.category] || 0) + 1;

      const pieces = calculateTotalPieces(item) || 0;

      // cost per piece (buyingPricePerUnit is per supplier/master unit)
      let costPerPiece = 0;
      if (item.buyingPricePerUnit && item.supplierUnitQuantity) {
        costPerPiece = (parseFloat(item.buyingPricePerUnit) || 0) / (parseFloat(item.supplierUnitQuantity) || 1);
      } else if (item.buyingPricePerUnit) {
        costPerPiece = parseFloat(item.buyingPricePerUnit) || 0;
      }

      totalValue += pieces * costPerPiece;

      // determine selling price per piece
      let sellingPerPiece = 0;
      if (item.sellingPricePerPiece) {
        sellingPerPiece = parseFloat(item.sellingPricePerPiece) || 0;
      } else if (Array.isArray(item.packagingStructure) && item.packagingStructure.length > 0) {
        const layers = item.packagingStructure;
        const isMeasurement = (u) => { try { return /\b(KG|G|ML|L)\b/.test((u || "").toString().toUpperCase()); } catch { return false; } };
        // find last non-measurement layer with a sellingPrice
        let lastIdx = -1;
        for (let i = layers.length - 1; i >= 0; i--) {
          if (!isMeasurement(layers[i].unit) && layers[i].sellingPrice != null) { lastIdx = i; break; }
        }
        if (lastIdx >= 0) {
          const priceLayer = layers[lastIdx];
          // pieces represented by one unit of that layer = product of inner layers
          let piecesPerThisLayer = 1;
          for (let j = lastIdx + 1; j < layers.length; j++) {
            if (isMeasurement(layers[j].unit)) continue;
            piecesPerThisLayer *= parseInt(layers[j].qty) || 1;
          }
          sellingPerPiece = piecesPerThisLayer > 0 ? (parseFloat(priceLayer.sellingPrice) || 0) / piecesPerThisLayer : 0;
        } else if (layers[0] && layers[0].sellingPrice) {
          const masterPrice = parseFloat(layers[0].sellingPrice) || 0;
          let piecesPerMaster = 1;
          for (let j = 1; j < layers.length; j++) {
            if (isMeasurement(layers[j].unit)) continue;
            piecesPerMaster *= parseInt(layers[j].qty) || 1;
          }
          sellingPerPiece = piecesPerMaster > 0 ? masterPrice / piecesPerMaster : 0;
        }
      }

      expectedRevenue += pieces * (sellingPerPiece || 0);
    });

    setStats({
      total: allItems.length,
      lowStock,
      totalValue: Math.round(totalValue),
      expectedRevenue: Math.round(expectedRevenue),
      categories: categoryCount
    });
  }, [allItems, search, category, stockFilter]);

  const handleDelete = async (id, productName) => {
    if (!confirm(`Delete "${productName}"?`)) return;

    try {
      await fetch(`${API_BASE_URL}/api/inventory/${id}`, {
        method: "DELETE",
      });
    } catch (err) {
      console.error("Delete failed:", err);
      alert("Failed to delete item");
    }
  };

  const calculateTotalPieces = (item) => {
    // Prefer packagingStructure if available (saved from Add/Edit form)
    if (Array.isArray(item.packagingStructure) && item.packagingStructure.length > 0) {
      // For each layer, multiply its stock by the number of innermost pieces it represents
      const layers = item.packagingStructure;

      // DEBUG: Log for items with multiple layers
      if (item.productName.includes("FLOUR") || item.productName.includes("flour")) {
        console.log(`[DEBUG] ${item.productName}: layers.length = ${layers.length}`);
        layers.forEach((l, idx) => console.log(`[DEBUG] Raw layer ${idx}:`, l));
      }

      const isMeasurement = (u) => {
        try { return /\b(KG|G|ML|L)\b/.test((u || "").toString().toUpperCase()); } catch { return false; }
      };

      const piecesPerLayer = (index) => {
        // product of qty of inner layers (index+1 .. end), skip measurement units
        // For innermost layer, return 1 (it is the piece unit itself)
        let acc = 1;
        for (let i = index + 1; i < layers.length; i++) {
          const l = layers[i];
          if (isMeasurement(l.unit)) continue;
          acc *= parseInt(l.qty) || 1;
        }
        return acc;
      };

      let total = 0;
      for (let i = 0; i < layers.length; i++) {
        const layer = layers[i];
        console.log(`[DEBUG-LOOP] i=${i}, layer=`, layer);

        if (!layer) {
          console.log(`[DEBUG-LOOP] Layer ${i} is falsy, skipping`);
          continue;
        }
        if (isMeasurement(layer.unit)) {
          console.log(`[DEBUG-LOOP] Layer ${i} (${layer.unit}) is measurement, skipping`);
          continue;
        }

        // Ensure stock is parsed as integer, handle both number and string types
        let stock = 0;
        if (layer.stock != null) {
          stock = typeof layer.stock === 'string' ? parseInt(layer.stock) : layer.stock;
        }
        if (isNaN(stock)) stock = 0;
        const multiplier = piecesPerLayer(i);
        total += stock * multiplier;

        console.log(`[DEBUG-LOOP] Layer ${i}: stock=${stock}, multiplier=${multiplier}, total now=${total}`);
      }

      if (item.productName.includes("FLOUR") || item.productName.includes("flour")) {
        console.log(`[DEBUG] FINAL Total pieces = ${total}`);
      }

      return total;
    }

    // Fallback to legacy fields
    if (item.supplierUnit === "UNIT") return item.stockInSupplierUnits;

    const fullUnitPieces = (item.stockInSupplierUnits || 0) * (item.supplierUnitQuantity || 1);
    const subUnitPieces = item.hasSubUnits && item.stockInSubUnits
      ? (item.stockInSubUnits || 0) * (item.piecesPerSubUnit || 1)
      : 0;

    return fullUnitPieces + subUnitPieces;
  };

  const calculateProfit = (item) => {
    if (!item.buyingPricePerUnit || !item.sellingPricePerPiece || !item.supplierUnitQuantity) return null;
    const costPerPiece = item.buyingPricePerUnit / item.supplierUnitQuantity;
    const profitPerPiece = item.sellingPricePerPiece - costPerPiece;
    const profitMargin = ((profitPerPiece / costPerPiece) * 100).toFixed(0);
    return { profitPerPiece: profitPerPiece.toFixed(2), profitMargin };
  };

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="glass-panel px-10 py-8 text-center">
          <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-slate-600 border-t-sky-400" />
          <p className="text-sm text-slate-300">Loading inventory…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex w-full flex-col gap-6">
      {/* Top heading */}
      <div className="flex items-center justify-between gap-4 text-slate-900">
        <div>
          <h1 className="text-2xl font-semibold">Inventory</h1>
          <p className="text-sm text-slate-500">
            Migingo Store Keeper Dashboard
          </p>
        </div>
        <div className="hidden items-center gap-2 md:flex">
          <Link href="/dashboard/add" className="btn-primary text-xs">
            <Plus className="mr-1 h-4 w-4" />
            New item
          </Link>
          <Link href="/issue-stock" className="btn-ghost text-xs">
            Issue Stock
          </Link>
          <Link href="/vehicles" className="btn-ghost text-xs">
            Vehicles
          </Link>
          <Link href="/sales-team" className="btn-ghost text-xs">
            Sales Team
          </Link>
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <div className="glass-panel flex flex-col justify-between px-4 py-4">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-sky-600">
            Total items
          </p>
          <div className="mt-2 flex items-end justify-between">
            <p className="text-4xl font-semibold text-slate-900">
              {stats.total}
            </p>
            <Package size={24} className="text-sky-400/80" />
          </div>
        </div>

        <div className="glass-panel flex flex-col justify-between px-4 py-4">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-amber-600">
            Low stock
          </p>
          <div className="mt-2 flex items-end justify-between">
            <p className="text-4xl font-semibold text-amber-700">
              {stats.lowStock}
            </p>
            <AlertTriangle size={24} className="text-amber-300/80" />
          </div>
        </div>

        <div className="glass-panel flex flex-col justify-between px-4 py-4">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-emerald-600">
            Stock value
          </p>
          <div className="mt-2 flex items-end justify-between">
            <p className="text-2xl font-semibold text-emerald-700">
              KSh {stats.totalValue.toLocaleString()}
            </p>
            <TrendingUp size={24} className="text-emerald-300/80" />
          </div>
        </div>

        <div className="glass-panel flex flex-col justify-between px-4 py-4">
          <p className="text-xs font-medium uppercase tracking-[0.18em] text-violet-600">
            Expected revenue
          </p>
          <div className="mt-2 flex items-end justify-between">
            <p className="text-2xl font-semibold text-violet-700">
              KSh {stats.expectedRevenue.toLocaleString()}
            </p>
            <TrendingUp size={24} className="text-violet-300/80" />
          </div>
        </div>


      </div>

      {/* Controls */}
      <div className="glass-panel px-5 py-5 text-slate-900 text-sm">
        <div className="flex flex-col gap-3 md:flex-row md:items-center">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={18} />
            <input
              type="text"
              placeholder="Search by name or category"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="input-field pl-9 text-xs"
            />
          </div>

          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="input-field h-10 max-w-[170px] text-xs"
          >
            <option value="all">All categories</option>
            <option value="sweets">Sweets</option>
            <option value="juice">Juice</option>
            <option value="biscuits">Biscuits</option>
            <option value="baking ingredients">Baking ingredients</option>
            <option value="seasoning / mchuzi mix">Seasoning</option>
            <option value="household">Household</option>
            <option value="misc">Others</option>
          </select>

          <select
            value={stockFilter}
            onChange={(e) => setStockFilter(e.target.value)}
            className="input-field h-10 max-w-[150px] text-xs"
          >
            <option value="all">All stock</option>
            <option value="low">Low only</option>
            <option value="out">Out of stock</option>
          </select>

          <div className="flex gap-2 md:hidden">
            <Link href="/dashboard/add" className="btn-primary flex-1 text-xs">
              <Plus className="mr-1 h-4 w-4" />
              New item
            </Link>
            <Link href="/import" className="btn-ghost flex-1 text-xs">
              Import
            </Link>
          </div>
        </div>

        {(search || category !== "all" || stockFilter !== "all") && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[11px]">
            <span className="text-slate-400">Filters:</span>
            {search && (
              <span className="chip">
                Search: <span className="ml-1 text-slate-100">{search}</span>
              </span>
            )}
            {category !== "all" && (
              <span className="chip">Category: {category}</span>
            )}
            {stockFilter !== "all" && (
              <span className="chip">Stock: {stockFilter}</span>
            )}
            <button
              onClick={() => {
                setSearch(""); setCategory("all"); setStockFilter("all");
              }}
              className="text-[11px] text-slate-400 underline underline-offset-2"
            >
              Clear
            </button>
          </div>
        )}
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-xs text-slate-500">
        <span>
          Showing{" "}
          <span className="font-semibold text-slate-900">{items.length}</span>{" "}
          of {stats.total} items
        </span>
      </div>

      {/* Table */}
      <div className="glass-panel overflow-hidden text-slate-900 text-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase tracking-[0.12em] text-slate-500">
              <tr>
                <th className="px-4 py-3 text-left">Product</th>
                <th className="px-4 py-3 text-left">Store Stock</th>
                <th className="px-4 py-3 text-right">Supplier cost</th>
                <th className="px-4 py-3 text-right">My price</th>
                <th className="px-4 py-3 text-right">Profit / pc</th>
                <th className="px-4 py-3 text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.length > 0 ? (
                items.map((item) => {
                  const isLowStock = item.stockInSupplierUnits <= item.lowStockAlert;
                  const isOutOfStock = item.stockInSupplierUnits === 0;
                  const profit = calculateProfit(item);
                  const totalPieces = calculateTotalPieces(item);

                  return (
                    <tr
                      key={item.id}
                      className={
                        isOutOfStock
                          ? "bg-rose-50"
                          : isLowStock
                            ? "bg-amber-50"
                            : "hover:bg-slate-50 transition-colors"
                      }
                    >
                      {/* PRODUCT NAME & CATEGORY */}
                      <td className="px-4 py-3 align-top">
                        <div className="mb-1 text-sm font-semibold text-slate-900">{item.productName}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="text-[11px] text-slate-500 px-2 py-0.5 rounded bg-slate-100">{item.category}</span>
                          {isOutOfStock && (
                            <span className="ml-1 text-[11px] text-rose-700 bg-rose-50 px-2 py-0.5 rounded">Out of stock</span>
                          )}
                          {!isOutOfStock && isLowStock && (
                            <span className="ml-1 text-[11px] text-amber-800 bg-amber-50 px-2 py-0.5 rounded">Low stock</span>
                          )}
                        </div>
                      </td>

                      {/* STORE STOCK: show layer breakdown + total pieces */}
                      <td className="px-4 py-3 align-top">
                        {Array.isArray(item.packagingStructure) && item.packagingStructure.length > 0 ? (
                          <div className="space-y-1">
                            <div className="flex flex-wrap gap-3">
                              {item.packagingStructure.map((layer, idx) => {
                                if (!layer) return null;
                                // Handle both number and string types for stock
                                let stock = 0;
                                if (layer.stock != null) {
                                  stock = typeof layer.stock === 'string' ? parseInt(layer.stock) : layer.stock;
                                }
                                if (isNaN(stock)) stock = 0;
                                const unit = layer.unit || "";
                                return (
                                  <div key={idx} className="flex items-baseline gap-2">
                                    <span className="text-sm font-semibold text-slate-900">{stock}</span>
                                    <span className="text-[11px] text-slate-400">{unit}</span>
                                  </div>
                                );
                              })}
                            </div>
                            <div className="mt-1 text-[12px] text-slate-500">
                              Total pieces: <span className="font-semibold text-sky-700">{totalPieces.toLocaleString()}</span>
                            </div>
                          </div>
                        ) : (
                          <div>
                            <div className="flex items-baseline gap-1">
                              <span className="text-base font-semibold text-slate-900">{item.stockInSupplierUnits}</span>
                              <span className="text-[11px] text-slate-400">{item.supplierUnit || "CTN"}</span>
                            </div>
                            <div className="mt-1 text-[12px] text-slate-500">Total pieces: <span className="font-semibold text-sky-700">{totalPieces.toLocaleString()}</span></div>
                          </div>
                        )}
                      </td>

                      {/* TOTAL PIECES AVAILABLE - removed (now hidden in detail view) */}

                      {/* BUYING PRICE */}
                      <td className="px-4 py-3 align-top text-right">
                        <div className="text-lg font-semibold text-slate-900">KSh {(item.buyingPricePerUnit || 0).toLocaleString()}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">per {item.supplierUnit || "CTN"}</div>
                      </td>

                      {/* MY PRICE (master unit) */}
                      <td className="px-4 py-3 align-top text-right">
                        {Array.isArray(item.packagingStructure) && item.packagingStructure.length > 0 ? (
                          <div>
                            <div className="text-lg font-semibold text-emerald-700">KSh {(item.packagingStructure[0]?.sellingPrice || 0).toLocaleString()}</div>
                            <div className="mt-0.5 text-[11px] text-slate-400">per {item.packagingStructure[0]?.unit || item.supplierUnit || "master"}</div>
                            <div className="mt-2 text-right space-y-1">
                              {item.packagingStructure.slice(1).map((layer, idx) => {
                                if (!layer) return null;
                                const price = layer.sellingPrice;
                                if (price == null) return null;
                                return (
                                  <div key={idx} className="text-[12px] text-slate-600">{layer.unit}: KSh {parseFloat(price).toLocaleString()}</div>
                                );
                              })}
                            </div>
                          </div>
                        ) : (
                          <div className="text-right">
                            <div className="text-lg font-semibold text-emerald-700">KSh {(item.sellingPricePerPiece || 0).toLocaleString()}</div>
                            <div className="mt-0.5 text-[11px] text-slate-400">per {item.supplierUnit || "master"}</div>
                          </div>
                        )}
                      </td>

                      {/* PROFIT */}
                      <td className="px-4 py-3 align-top text-right">
                        {profit ? (
                          <div className="inline-flex flex-col items-end">
                            <div className={`px-2 py-1 rounded text-xs font-semibold ${profit.profitPerPiece >= 0 ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-700'}`}>
                              {profit.profitPerPiece >= 0 ? '+' : ''}{profit.profitMargin}%
                            </div>
                            <div className="text-[12px] text-slate-600 mt-1">KSh {profit.profitPerPiece} / pc</div>
                          </div>
                        ) : (
                          <div className="text-[10px] text-slate-500">Add prices to see margin</div>
                        )}
                      </td>

                      {/* ACTIONS */}
                      <td className="px-4 py-3 align-top text-center">
                        <div className="flex items-center justify-center gap-2">
                          <Link
                            href={`/dashboard/${item.id}`}
                            onClick={() => {
                              if (typeof window !== "undefined") {
                                try { window.sessionStorage.setItem("itemDetails", JSON.stringify(item)); } catch (e) { console.error(e); }
                              }
                            }}
                            title="View"
                            className="btn-ghost p-2 rounded"
                          >
                            View
                          </Link>
                          <Link
                            href={`/dashboard/${item.id}/edit`}
                            onClick={() => {
                              if (typeof window !== "undefined") {
                                try { window.sessionStorage.setItem("editItem", JSON.stringify(item)); } catch (e) { console.error(e); }
                              }
                            }}
                            title="Edit"
                            className="btn-ghost p-2 rounded"
                          >
                            <Edit size={14} />
                          </Link>
                          <button
                            onClick={() => handleDelete(item.id, item.productName)}
                            title="Delete"
                            className="btn-danger p-2 rounded"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan="6" className="px-6 py-10 text-center text-[12px] text-slate-400">
                    {search || category !== "all" || stockFilter !== "all" ? (
                      <>
                        <p className="mb-2">No items match your filters.</p>
                        <button
                          onClick={() => { setSearch(""); setCategory("all"); setStockFilter("all"); }}
                          className="text-sky-300 underline underline-offset-2"
                        >
                          Clear filters
                        </button>
                      </>
                    ) : (
                      <>
                        <p className="mb-2">No items yet.</p>
                        <Link
                          href="/sales-dashboard"
                          className="text-sky-300 underline underline-offset-2"
                        >
                          Sales Dashboard
                        </Link>
                      </>
                    )}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

    </div>
  );
}
