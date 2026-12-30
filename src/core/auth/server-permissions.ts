// Server permission each screen needs, matching the [Authorize] policy of the API it calls.
// A screen the server would refuse is not offered.
const ROUTE_PERMISSIONS: Array<[RegExp, string]> = [
  [/^\/settings\/users\/create$/, "user.create"],
  [/^\/settings\/users\/[^/]+\/edit$/, "user.update"],
  [/^\/settings\/users(\/|$)/, "user.read"],
  [/^\/settings\/roles\/create$/, "role.create"],
  [/^\/settings\/roles(\/|$)/, "role.read"],
  [/^\/settings\/branches\/create$/, "user.create"],
  [/^\/settings\/branches\/[^/]+\/edit$/, "user.update"],
  [/^\/settings\/branches(\/|$)/, "user.read"],
  [/^\/customers\/create$/, "customer.manage"],
  [/^\/customers\/[^/]+\/edit$/, "customer.manage"],
  [/^\/customers(\/|$)/, "customer.read"],
];

export const permissionForRoute = (path: string): string | null =>
  ROUTE_PERMISSIONS.find(([pattern]) => pattern.test(path))?.[1] ?? null;
