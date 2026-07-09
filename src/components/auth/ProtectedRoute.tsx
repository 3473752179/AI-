import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";

import { useAppStore } from "@/store/useAppStore";

interface ProtectedRouteProps {
  children: ReactNode;
}

export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const activeUser = useAppStore((state) => state.activeUser);

  if (!activeUser) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
}
