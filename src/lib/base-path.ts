// Next Link and router already prefix their routes. Use this for raw URLs.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || "";

// NextAuth may rebuild the request with the full path instead of Next's route.
export function routePath(pathname: string): string {
  if (!basePath) return pathname;
  if (pathname === basePath) return "/";
  return pathname.startsWith(basePath + "/") ? pathname.slice(basePath.length) : pathname;
}

export function withBasePath(path: string): string {
  if (!basePath || !path.startsWith("/") || path.startsWith("//")) return path;
  if (path === basePath || path.startsWith(basePath + "/")) return path;
  return basePath + path;
}
