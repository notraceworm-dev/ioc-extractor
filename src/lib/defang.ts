import type { Ioc, IocType } from "./types";

function defangDots(value: string): string {
  return value.replace(/\./g, "[.]");
}

const DEFANGED_SCHEMES: Record<string, string> = {
  http: "hxxp",
  https: "hxxps",
  ftp: "fxp",
};

/**
 * SOC convention: defang the scheme and host only, never the path or query.
 * Paths often contain payload names and parameters that must stay readable
 * (e.g. hxxps://evil[.]example/stage2.ps1?user=j.doe@example.com).
 */
function defangUrl(value: string): string {
  const scheme = /^([a-z][a-z0-9+.-]*):\/\//i.exec(value);
  let prefix = "";
  let rest = value;
  if (scheme) {
    const name = (scheme[1] ?? "").toLowerCase();
    prefix = `${DEFANGED_SCHEMES[name] ?? name}://`;
    rest = value.slice(scheme[0].length);
  }
  const cut = rest.search(/[/?#]/);
  if (cut === -1) return `${prefix}${defangDots(rest)}`;
  return `${prefix}${defangDots(rest.slice(0, cut))}${rest.slice(cut)}`;
}

/**
 * Display/export form for human sharing. Machine-readable hunting and
 * blocking formats never use this function — they keep real values.
 */
export function defangValue(type: IocType, value: string): string {
  switch (type) {
    case "url":
      return defangUrl(value);
    case "domain":
    case "ipv4":
      return defangDots(value);
    case "email":
      return value.replace(/@/g, "[@]").replace(/\./g, "[.]");
    default:
      return value;
  }
}

export function formatValue(ioc: Pick<Ioc, "type" | "value">, defanged: boolean): string {
  return defanged ? defangValue(ioc.type, ioc.value) : ioc.value;
}
