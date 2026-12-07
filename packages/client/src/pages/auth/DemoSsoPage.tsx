import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { setAuthPersistence, useAuthStore } from "@/lib/auth-store";
import { getPaymentRestrictionDestination } from "@/lib/organization-access";

let handoffKey = "";
let exchange: Promise<any> | undefined;

function captureHandoffKey() {
  const fragment = new URLSearchParams(window.location.hash.slice(1));
  if (fragment.has("sso_key")) {
    handoffKey = fragment.get("sso_key") || "";
    exchange = undefined;
    window.history.replaceState(null, "", "/sso/return");
  }
}

function exchangeKey() {
  if (!exchange) {
    exchange = axios.post("/api/v1/auth/demo-sso/exchange", { sso_key: handoffKey })
      .then((response) => response.data.data);
  }
  return exchange;
}

export default function DemoSsoPage() {
  captureHandoffKey();
  const navigate = useNavigate();
  const existingUser = useAuthStore((state) => state.user);
  const authenticated = useAuthStore((state) => state.isAuthenticated);
  const login = useAuthStore((state) => state.login);
  const [confirmed, setConfirmed] = useState(!authenticated);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!confirmed) return;
    let current = true;
    if (!handoffKey) {
      setError("This demo link is invalid. Please launch the demo again.");
      return;
    }
    exchangeKey().then((result) => {
      if (!current) return;
      const user = {
        id: result.user.id,
        email: result.user.email,
        first_name: result.user.first_name,
        last_name: result.user.last_name,
        role: result.user.role,
        org_id: result.org?.id ?? result.user.organization_id ?? 0,
        org_name: result.org?.name ?? "EMP Cloud Platform",
        payment_restricted: Boolean(result.payment_restricted),
      };
      handoffKey = "";
      setAuthPersistence(false);
      login(user, result.tokens);
      navigate(user.payment_restricted ? getPaymentRestrictionDestination(user) : "/", { replace: true });
    }).catch(() => {
      if (current) {
        handoffKey = "";
        setError("This demo link has expired or was already used. Please launch the demo again.");
      }
    });
    return () => { current = false; };
  }, [confirmed, login, navigate]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <section className="w-full max-w-md rounded-xl border border-border bg-card p-6 shadow-sm">
        <h1 className="text-xl font-semibold text-foreground">EmpCloud demo</h1>
        {error ? (
          <><p role="alert" className="mt-3 text-sm text-red-600">{error}</p><Link className="mt-4 inline-block text-sm text-brand-600 underline" to="/login">Go to sign in</Link></>
        ) : !confirmed ? (
          <>
            <p className="mt-3 text-sm text-muted-foreground">You are signed in as {existingUser?.email}. Continue to switch to the shared demo account?</p>
            <div className="mt-5 flex gap-3">
              <button type="button" onClick={() => setConfirmed(true)} className="rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white">Continue to demo</button>
              <Link to="/" onClick={() => { handoffKey = ""; exchange = undefined; }} className="rounded-lg border border-border px-4 py-2 text-sm text-foreground">Cancel</Link>
            </div>
          </>
        ) : <p role="status" className="mt-3 text-sm text-muted-foreground">Signing in to the demo?</p>}
      </section>
    </main>
  );
}
