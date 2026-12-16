import { lazy } from "react";
import { Route } from "react-router-dom";

// Biometrics dashboard / enrollment / QR / devices / logs / settings pages
// were removed — only the self-service Kiosk PIN page is kept. Biometric
// attendance is driven by the v3 legacy kiosk stack at /api/v3/biometric/*.
const KioskBiometricPage = lazy(() => import("@/pages/biometrics/KioskBiometricPage"));
const ServiceTerminalPage = lazy(() => import("@/pages/biometrics/ServiceTerminalPage"));

export const biometricRoutes = (
  <>
    <Route path="/biometrics/kiosk-pin" element={<KioskBiometricPage />} />
    <Route path="/terminals" element={<ServiceTerminalPage />} />
    <Route path="/terminals/activity" element={<ServiceTerminalPage activity />} />
  </>
);
