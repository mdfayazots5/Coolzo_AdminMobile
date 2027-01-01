/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as React from "react"
import { cn } from "@/lib/utils"
import { PermissionAction, PermissionSet } from "@/core/auth/rbac-engine"

interface PermissionMatrixWidgetProps {
  permissions: PermissionSet;
  onChange?: (permissions: PermissionSet) => void;
  isReadOnly?: boolean;
}

const MODULES = [
  'dashboard',
  'operations',
  'service-requests',
  'scheduling',
  'jobs',
  'attendance',
  'amc',
  'equipment',
  'inventory',
  'billing',
  'finance',
  'support',
  'team',
  'customers',
  'marketing',
  'reports',
  'settings',
  'profile'
];

const ACTIONS: PermissionAction[] = ['view', 'create', 'edit', 'delete', 'approve', 'export'];

export function PermissionMatrixWidget({ permissions, onChange, isReadOnly = false }: PermissionMatrixWidgetProps) {
  const togglePermission = (module: string, action: PermissionAction) => {
    if (isReadOnly || !onChange) return;

    const currentModulePerms = permissions[module] || [];
    let newModulePerms: PermissionAction[];

    if (currentModulePerms.includes(action)) {
      newModulePerms = currentModulePerms.filter(a => a !== action);
    } else {
      newModulePerms = [...currentModulePerms, action];
    }

    onChange({
      ...permissions,
      [module]: newModulePerms
    });
  };

  // Ticks a whole row or column; if it is already fully ticked, clears it.
  const toggleMany = (modules: string[], actions: PermissionAction[]) => {
    if (isReadOnly || !onChange) return;
    const allOn = isAllOn(modules, actions);
    const next: PermissionSet = { ...permissions };
    modules.forEach(module => {
      const others = (next[module] || []).filter(a => !actions.includes(a));
      next[module] = allOn ? others : [...others, ...actions];
    });
    onChange(next);
  };

  const isAllOn = (modules: string[], actions: PermissionAction[]) =>
    modules.every(module => actions.every(action => permissions[module]?.includes(action)));

  const name = (module: string) =>
    module === "amc" ? "AMC" : module.charAt(0).toUpperCase() + module.slice(1).replace("-", " ");

  const box = (label: string, checked: boolean, onToggle: () => void) => (
    <label className="flex size-11 mx-auto items-center justify-center cursor-pointer">
      <input
        type="checkbox"
        aria-label={label}
        checked={checked}
        disabled={isReadOnly}
        onChange={onToggle}
        className="size-5 accent-[#1B2A4A]"
      />
    </label>
  );

  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <p className="sm:hidden px-3 py-2 text-xs text-brand-muted">Swipe sideways to see every column.</p>
      <table className="keep-grid w-full text-left border-collapse">
        <thead>
          <tr className="bg-brand-navy/5">
            <th className="p-2 text-xs font-bold text-brand-navy border-b border-border">Module (tick for all)</th>
            {ACTIONS.map(action => (
              <th key={action} className="p-2 text-xs font-bold text-brand-navy text-center border-b border-border capitalize">
                {action}
                {box(`All modules: ${action}`, isAllOn(MODULES, [action]), () => toggleMany(MODULES, [action]))}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {MODULES.map(module => (
            <tr key={module} className="hover:bg-brand-navy/[0.02] transition-colors">
              <td className="px-2 text-sm font-bold text-brand-navy border-b border-border">
                <label className="flex min-h-11 items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    aria-label={`${name(module)}: all actions`}
                    checked={isAllOn([module], ACTIONS)}
                    disabled={isReadOnly}
                    onChange={() => toggleMany([module], ACTIONS)}
                    className="size-5 shrink-0 accent-[#1B2A4A]"
                  />
                  {name(module)}
                </label>
              </td>
              {ACTIONS.map(action => (
                <td key={action} className="p-0 border-b border-border text-center">
                  {box(`${name(module)}: ${action}`, Boolean(permissions[module]?.includes(action)), () => togglePermission(module, action))}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
