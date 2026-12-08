import type { Ioc, IocType } from "./types";

/**
 * Display/export form. Defanging is applied to the types that actually carry
 * dots or an @ sign; hashes, CVEs, ATT&CK IDs, registry keys and file names
 * have nothing meaningful to defang.
 */
export function defangValue(type: IocType, value: string): string {
  switch (type) {
    case "url":
      return value
        .replace(/^https:/i, "hxxps:")
        .replace(/^http:/i, "hxxp:")
        .replace(/^ftp:/i, "fxp:")
        .replace(/\./g, "[.]");
    case "domain":
    case "ipv4":
      return value.replace(/\./g, "[.]");
    case "email":
      return value.replace(/@/g, "[at]").replace(/\./g, "[.]");
    default:
      return value;
  }
}

export function formatValue(ioc: Pick<Ioc, "type" | "value">, defanged: boolean): string {
  return defanged ? defangValue(ioc.type, ioc.value) : ioc.value;
}
