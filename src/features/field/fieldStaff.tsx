/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useNavigate } from "react-router-dom";
import { AdminCard } from "@/components/shared/Cards";
import { AdminButton } from "@/components/shared/AdminButton";
import { UserRole } from "@/store/auth-store";

export const isFieldStaff = (role?: UserRole) => role === UserRole.TECHNICIAN || role === UserRole.HELPER;

// Shown to office roles instead of the screens where field staff record their own work.
export function FieldStaffOnly() {
  const navigate = useNavigate();

  return (
    <AdminCard className="space-y-3 p-8 text-center">
      <h1 className="text-lg font-bold text-brand-navy">This screen is for field staff</h1>
      <p className="text-sm text-brand-muted">Technicians and helpers see their own jobs here. Follow your team from these screens.</p>
      <div className="flex flex-wrap justify-center gap-2">
        <AdminButton onClick={() => navigate("/team")}>View team</AdminButton>
        <AdminButton variant="outline" onClick={() => navigate("/attendance")}>Team attendance</AdminButton>
      </div>
    </AdminCard>
  );
}
