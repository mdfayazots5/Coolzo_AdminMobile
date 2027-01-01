import * as React from "react";
import { ModuleLinkCard } from "../components/ModuleLinkCard";
import { SETTINGS_SHORTCUTS } from "../modules/settings-shortcuts";
import { useAuthStore } from "../store/session-store";

export function SettingsHomeScreen() {
  const user = useAuthStore((state) => state.user);
  const visible = SETTINGS_SHORTCUTS.filter((shortcut) => {
    if (!shortcut.roles?.length) {
      return true;
    }

    return user ? shortcut.roles.includes(user.role) : false;
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-navy">Settings</h1>
        <p className="text-sm text-brand-muted">Choose what you want to set up.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {visible.map((shortcut) => (
          <React.Fragment key={shortcut.id}>
            <ModuleLinkCard shortcut={shortcut} />
          </React.Fragment>
        ))}
      </div>
    </div>
  );
}
