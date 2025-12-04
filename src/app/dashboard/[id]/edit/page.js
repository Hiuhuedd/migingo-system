"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import AddEditModal from "../../../../components/AddEditModal";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_BASE_URL || "http://localhost:8080";

export default function EditItemPage() {
  const { id } = useParams();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!id) return;

    // Try to restore item from sessionStorage (set when clicking Edit on dashboard)
    if (typeof window !== "undefined") {
      try {
        const cached = window.sessionStorage.getItem("editItem");
        if (cached) {
          const parsed = JSON.parse(cached);
          if (parsed && parsed.id?.toString() === id.toString()) {
            setItem(parsed);
            setLoading(false);
            return;
          }
        }
      } catch (e) {
        console.error("Failed to restore cached item", e);
      }
    }

    const fetchItem = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/api/inventory/${id}`);
        if (!res.ok) {
          const message = `Failed to load item (status ${res.status})`;
          throw new Error(message);
        }
        const data = await res.json();
        setItem(data);
      } catch (err) {
        setError(err.message || "Failed to load item");
      } finally {
        setLoading(false);
      }
    };

    fetchItem();
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-gray-600 text-lg">Loading item...</p>
      </div>
    );
  }

  if (error || !item) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <p className="text-red-600 text-lg">
          {error || "Item not found"}
        </p>
      </div>
    );
  }

  return <AddEditModal item={item} />;
}


