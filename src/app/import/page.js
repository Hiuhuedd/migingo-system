'use client';

import { useState, useEffect } from "react";
import { Search, Plus, Check, ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function ImportFromSupplier() {
  const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

  const [supplierItems, setSupplierItems] = useState([]);
  const [filteredItems, setFilteredItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [addedItems, setAddedItems] = useState(new Set());
  const [adding, setAdding] = useState(new Set());
  const [searchTerm, setSearchTerm] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");

  useEffect(() => {
    fetch(`${API_BASE_URL}/api/suppliers`)
      .then(res => res.json())
      .then(data => {
        setSupplierItems(data);
        setFilteredItems(data);
        setLoading(false);
      })
      .catch(err => {
        console.error("Failed to load suppliers:", err);
        setLoading(false);
      });
  }, [API_BASE_URL]);

  // Filter items
  useEffect(() => {
    let filtered = [...supplierItems];

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(item =>
        item.name.toLowerCase().includes(term) ||
        item.category?.toLowerCase().includes(term)
      );
    }

    if (categoryFilter !== "all") {
      filtered = filtered.filter(item => item.category === categoryFilter);
    }

    setFilteredItems(filtered);
  }, [searchTerm, categoryFilter, supplierItems]);

  const handleAddToInventory = async (item) => {
    if (adding.has(item.name)) return;

    setAdding(prev => new Set(prev).add(item.name));
    try {
      const res = await fetch(`${API_BASE_URL}/api/inventory/import`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ supplierItem: item })
      });

      if (res.ok) {
        setAddedItems(prev => new Set(prev).add(item.name));
      } else {
        const error = await res.json();
        alert("Error: " + (error.error || "Failed to add"));
      }
    } catch (err) {
      alert("Network error");
    } finally {
      setAdding(prev => new Set([...prev].filter(x => x !== item.name)));
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-blue-600 mx-auto mb-4"></div>
          <p className="text-xl text-gray-600">Loading supplier catalog...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-6xl mx-auto p-6">
      {/* Header */}
      <div className="mb-8">
        <Link href="/" className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-800 font-semibold mb-4">
          <ArrowLeft size={20} />
          Back to Dashboard
        </Link>
        <h1 className="text-3xl font-bold text-gray-800 mb-2">Import from Supplier Catalog</h1>
        <p className="text-gray-600">Select items to add to your inventory</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-xl shadow-md p-6 mb-6">
        <div className="flex flex-col md:flex-row gap-4">
          <div className="flex-1 relative">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400" size={20} />
            <input
              type="text"
              placeholder="Search products..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="w-full pl-12 pr-4 py-3 border-2 border-gray-300 rounded-lg text-lg focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
            />
          </div>

          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="px-6 py-3 border-2 border-gray-300 rounded-lg text-lg focus:border-blue-500"
          >
            <option value="all">All Categories</option>
            <option value="sweets">Sweets</option>
            <option value="juice">Juice</option>
            <option value="biscuits">Biscuits</option>
            <option value="baking ingredients">Baking</option>
            <option value="seasoning / mchuzi mix">Seasoning</option>
            <option value="household">Household</option>
            <option value="misc">Others</option>
          </select>
        </div>

        <div className="mt-4 text-sm text-gray-600">
          Showing <span className="font-bold text-gray-800">{filteredItems.length}</span> of {supplierItems.length} items
        </div>
      </div>

      {/* Simple List */}
      <div className="bg-white rounded-xl shadow-md overflow-hidden">
        <table className="w-full">
          <thead className="bg-gray-100 border-b-2 border-gray-200">
            <tr>
              <th className="px-6 py-4 text-left font-bold text-gray-700">Product Name</th>
              <th className="px-6 py-4 text-left font-bold text-gray-700">Category</th>
              <th className="px-6 py-4 text-left font-bold text-gray-700">Price per Carton</th>
              <th className="px-6 py-4 text-center font-bold text-gray-700">Action</th>
            </tr>
          </thead>
          <tbody>
            {filteredItems.length > 0 ? (
              filteredItems.map((item, idx) => (
                <tr key={idx} className="border-b hover:bg-gray-50 transition">
                  <td className="px-6 py-4">
                    <div className="font-semibold text-gray-800">{item.name}</div>
                    <div className="text-sm text-gray-500">{item.supplier}</div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-block bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm font-semibold">
                      {item.category || "misc"}
                    </span>
                  </td>
                  <td className="px-6 py-4">
                    <span className="font-bold text-green-700 text-lg">KSh {item.price}</span>
                    <span className="text-gray-500 ml-1">/ {item.unit}</span>
                  </td>
                  <td className="px-6 py-4 text-center">
                    {addedItems.has(item.name) ? (
                      <div className="inline-flex items-center gap-2 bg-green-100 text-green-800 px-4 py-2 rounded-lg font-bold">
                        <Check size={18} />
                        Added
                      </div>
                    ) : (
                      <button
                        onClick={() => handleAddToInventory(item)}
                        disabled={adding.has(item.name)}
                        className={`inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-lg font-semibold transition ${
                          adding.has(item.name) ? 'opacity-50 cursor-not-allowed' : ''
                        }`}
                      >
                        <Plus size={18} />
                        {adding.has(item.name) ? 'Adding...' : 'Add to Stock'}
                      </button>
                    )}
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="4" className="px-6 py-12 text-center text-gray-500">
                  No items found matching your search
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
