// src/app/page.js
'use client';

import { useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      await signInWithEmailAndPassword(auth, email, password);
      router.push("/dashboard");
    } catch (err) {
      setError("Wrong email or password");
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <div className="glass-panel relative w-full max-w-md px-8 py-10">
        <div className="absolute -top-10 left-8 h-10 w-10 rounded-2xl bg-gradient-to-br from-sky-400 to-blue-500 shadow-lg shadow-sky-500/40" />

        <div className="mb-8 flex flex-col items-center gap-2">
          <span className="text-xs uppercase tracking-[0.25em] text-sky-600">
            Migingo Store
          </span>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Store Team Login
          </h1>
          <p className="text-xs text-slate-600">
            Sign in with your team account to manage inventory.
          </p>
        </div>

        <form onSubmit={handleLogin} className="space-y-5">
          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-700">
              Work email
            </label>
            <input
              type="email"
              placeholder="you@migingo.co.ke"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="input-field"
              required
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-slate-700">
              Password
            </label>
            <input
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="input-field"
              required
            />
          </div>

          {error && (
            <p className="rounded-2xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={loading}
            className="btn-primary mt-2 w-full py-3 text-sm"
          >
            {loading ? "Logging in…" : "Continue"}
          </button>
        </form>
      </div>
    </div>
  );
}